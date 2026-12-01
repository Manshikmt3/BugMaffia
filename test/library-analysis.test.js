import assert from "node:assert/strict";
import test from "node:test";
import {
  collectLibraryTargets,
  parseDependencyManifests,
} from "../lib/library-analysis.js";

test("detects Python imports and distinguishes built-ins, external packages, and local uncertainty", () => {
  const code = [
    "import os",
    "import pandas as pd",
    "from project_helpers import normalize",
    "value = pd.DataFrame({})",
    "print(os.getcwd(), normalize(value))",
  ].join("\n");
  const { targets } = collectLibraryTargets(code, "python", [
    { path: "requirements.txt", content: "pandas>=2\n" },
  ]);
  const byName = new Map(targets.map((target) => [target.name, target]));

  assert.equal(byName.get("os").classification, "built-in");
  assert.equal(byName.get("pandas").classification, "external");
  assert.equal(byName.get("pandas").source, "imported and declared");
  assert.ok(byName.get("pandas").usedSymbols.includes("DataFrame"));
  assert.equal(byName.get("project_helpers").classification, "uncertain");
  assert.equal(byName.get("project_helpers").installCommand, "");
});

test("detects JavaScript packages and does not report relative imports as dependencies", () => {
  const code = [
    'import express from "express";',
    'import { readFile } from "node:fs/promises";',
    'import helper from "./helper.js";',
    "const app = express();",
    "readFile('file.txt');",
    "helper();",
  ].join("\n");
  const { targets } = collectLibraryTargets(code, "javascript", [
    {
      path: "package.json",
      content: JSON.stringify({ dependencies: { express: "^5.0.0" } }),
    },
  ]);
  const byName = new Map(targets.map((target) => [target.name, target]));

  assert.equal(byName.get("express").classification, "external");
  assert.equal(byName.get("express").source, "imported and declared");
  assert.equal(byName.get("node:fs/promises").classification, "built-in");
  assert.equal(byName.has("./helper.js"), false);
});

test("recognizes C++ standard headers and only lists symbols present in the snippet", () => {
  const { targets } = collectLibraryTargets(
    '#include <iostream>\nint main() { std::cout << "hello"; }',
    "cpp"
  );
  assert.equal(targets[0].classification, "built-in");
  assert.deepEqual(targets[0].usedSymbols, ["cout"]);
});

test("ignores imports inside source comments and Python docstrings", () => {
  const javascript = [
    "// require('fake-comment-package')",
    "const message = `",
    "import fakeTemplate from 'fake-template-package';",
    "`;",
    "import realPackage from 'real-package';",
    "realPackage();",
  ].join("\n");
  const jsTargets = collectLibraryTargets(javascript, "javascript").targets;
  assert.deepEqual(jsTargets.map((target) => target.name), ["real-package"]);

  const python = [
    '"""',
    "import fake_docstring_package",
    '"""',
    "# import fake_comment_package",
    "import os",
  ].join("\n");
  const pyTargets = collectLibraryTargets(python, "python").targets;
  assert.deepEqual(pyTargets.map((target) => target.name), ["os"]);
});

test("parses supported dependency manifests without treating declarations as imports", () => {
  const result = parseDependencyManifests([
    {
      path: "package.json",
      content: JSON.stringify({
        dependencies: { react: "^19" },
        devDependencies: { eslint: "^9" },
      }),
    },
    { path: "requirements.txt", content: "pandas>=2.0\n# ignored\nnumpy\n" },
    {
      path: "pyproject.toml",
      content: '[project]\ndependencies = [\n  "requests>=2",\n]\n',
    },
    { path: "Cargo.toml", content: '[dependencies]\nserde = "1"\n' },
    { path: "go.mod", content: "module example.com/app\nrequire (\n example.com/lib v1.2.0\n)\n" },
    {
      path: "pom.xml",
      content: "<project><dependencies><dependency><groupId>org.example</groupId><artifactId>demo</artifactId></dependency></dependencies></project>",
    },
  ]);
  const names = result.dependencies.map((dependency) => dependency.name);

  assert.deepEqual(names, [
    "react",
    "eslint",
    "pandas",
    "numpy",
    "requests",
    "serde",
    "example.com/lib",
    "org.example:demo",
  ]);
  assert.equal(result.warnings.length, 0);

  const { targets } = collectLibraryTargets("", "javascript", [
    { path: "package.json", content: '{"dependencies":{"react":"^19"}}' },
  ]);
  assert.equal(targets[0].name, "react");
  assert.match(targets[0].source, /not observed in submitted code/);
});

test("reports malformed manifests as warnings and enforces selection bounds", () => {
  const result = parseDependencyManifests([
    { path: "package.json", content: "not json" },
    { path: "package-lock.json", content: "{}" },
  ]);
  assert.deepEqual(result.dependencies, []);
  assert.equal(result.warnings.length, 2);
  const requirements = parseDependencyManifests([
    { path: "requirements.txt", content: "requests>=2\n-r dev-requirements.txt\n" },
  ]);
  assert.deepEqual(requirements.dependencies.map((item) => item.name), ["requests"]);
  assert.equal(requirements.warnings.length, 1);
  assert.throws(
    () => parseDependencyManifests(Array.from({ length: 21 }, () => ({ path: "requirements.txt", content: "" }))),
    /no more than 20/
  );
});
