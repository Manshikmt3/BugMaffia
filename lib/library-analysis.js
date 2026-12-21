import { builtinModules } from "node:module";

const PYTHON_STDLIB = new Set(
  `abc argparse array asyncio base64 bisect calendar collections concurrent
  contextlib copy csv dataclasses datetime decimal difflib email enum errno
  functools glob hashlib heapq html http importlib inspect io itertools json
  logging math multiprocessing pathlib pickle pprint queue random re secrets
  os platform shutil signal socket sqlite3 statistics string subprocess sys tempfile
  textwrap threading time tkinter types typing unittest urllib uuid warnings
  xml zipfile`.split(/\s+/)
);

const PYTHON_DISTRIBUTIONS = new Map([
  ["PIL", "Pillow"],
  ["cv2", "opencv-python"],
  ["sklearn", "scikit-learn"],
  ["yaml", "PyYAML"],
  ["bs4", "beautifulsoup4"],
]);



const COMMON_EXTERNALS = new Set(
  `axios chalk clsx commander express framer-motion groq-sdk lodash lucide-react
  next numpy pandas react react-dom requests sonner sqlalchemy tailwindcss zod`.split(
    /\s+/
  )
);

const FRAMEWORK_NAMES = new Set(
  `@angular/core django express fastapi flask next react svelte vue`.split(/\s+/)
);

const CPP_STDLIB = new Set(
  `algorithm array atomic bit bitset cassert cctype cerrno cfloat ciso646
  climits clocale cmath complex concepts condition_variable csetjmp csignal
  cstdarg cstddef cstdint cstdio cstdlib cstring ctime cuchar cwchar cwctype
  deque exception execution filesystem forward_list fstream functional future
  initializer_list iomanip ios iosfwd iostream istream iterator limits list
  map memory mutex new numeric optional ostream queue random ranges ratio
  regex scoped_allocator set shared_mutex span sstream stack stdexcept
  streambuf string string_view strstream system_error thread tuple type_traits
  typeindex typeinfo unordered_map unordered_set utility valarray variant
  vector`.split(/\s+/)
);

const CPP_HEADER_SYMBOLS = {
  algorithm: ["find", "max", "min", "reverse", "sort"],
  iostream: ["cerr", "cin", "cout", "endl"],
  iterator: ["begin", "end"],
  numeric: ["accumulate", "iota"],
  string: ["getline", "string"],
};

const NODE_BUILTINS = new Set(
  builtinModules.flatMap((name) => {
    const normalized = name.replace(/^node:/, "");
    return [name, normalized];
  })
);

const MAX_MANIFEST_FILES = 20;
const MAX_MANIFEST_FILE_CHARS = 20_000;
const MAX_MANIFEST_TOTAL_CHARS = 32_000;

function normalizeLanguage(language) {
  const normalized = String(language || "").trim().toLowerCase();
  if (["js", "jsx", "mjs", "cjs"].includes(normalized)) return "javascript";
  if (["ts", "tsx"].includes(normalized)) return "typescript";
  if (["c++", "cc", "cxx", "hpp", "h"].includes(normalized)) return "cpp";
  return normalized;
}

function addImport(imports, name, ecosystem, bindings = []) {
  if (!name) return;
  const key = `${ecosystem}:${name}`;
  const existing = imports.get(key);
  if (existing) {
    existing.bindings = [...new Set([...existing.bindings, ...bindings])];
  } else {
    imports.set(key, { name, ecosystem, bindings: [...new Set(bindings)] });
  }
}

function maskCommentsAndStrings(source, language) {
  const chars = source.split("");
  const normalized = normalizeLanguage(language);
  const isPython = normalized === "python";
  let state = "code";
  let quote = "";
  let tripleQuote = false;
  let escaped = false;

  const mask = (index) => {
    if (chars[index] !== "\n" && chars[index] !== "\r") chars[index] = " ";
  };

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (state === "line-comment") {
      if (char === "\n" || char === "\r") state = "code";
      else mask(index);
      continue;
    }
    if (state === "block-comment") {
      if (char === "*" && next === "/") {
        mask(index);
        mask(index + 1);
        index += 1;
        state = "code";
      } else {
        mask(index);
      }
      continue;
    }
    if (state === "string") {
      if (tripleQuote && source.slice(index, index + 3) === quote.repeat(3)) {
        mask(index);
        mask(index + 1);
        mask(index + 2);
        index += 2;
        state = "code";
        tripleQuote = false;
      } else if (!tripleQuote && escaped) {
        mask(index);
        escaped = false;
      } else if (!tripleQuote && char === "\\") {
        mask(index);
        escaped = true;
      } else if (!tripleQuote && char === quote) {
        mask(index);
        state = "code";
      } else {
        mask(index);
      }
      continue;
    }

    if (isPython && char === "#") {
      state = "line-comment";
      mask(index);
      continue;
    }
    if (!isPython && char === "/" && next === "/") {
      state = "line-comment";
      mask(index);
      mask(index + 1);
      index += 1;
      continue;
    }
    if (!isPython && char === "/" && next === "*") {
      state = "block-comment";
      mask(index);
      mask(index + 1);
      index += 1;
      continue;
    }
    if (char === "'" || char === '"' || (!isPython && char === "`")) {
      quote = char;
      tripleQuote = isPython && source.slice(index, index + 3) === char.repeat(3);
      state = "string";
      mask(index);
      if (tripleQuote) {
        mask(index + 1);
        mask(index + 2);
        index += 2;
      }
    }
  }

  return chars.join("");
}

function pythonImports(code) {
  const imports = new Map();
  const lines = maskCommentsAndStrings(code, "python").split(/\r\n|\n|\r/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fromImport = line.match(/^\s*from\s+([\w.]+)\s+import\s+(.+)/);
    if (fromImport) {
      let clause = fromImport[2];
      while (clause.includes("(") && !clause.includes(")") && index + 1 < lines.length) {
        clause += ` ${lines[++index].trim()}`;
      }
      const bindings = clause
        .replace(/[()]/g, "")
        .split(",")
        .map((item) => item.trim().split(/\s+as\s+/i).pop())
        .filter((name) => /^[A-Za-z_]\w*$/.test(name) && name !== "*");
      addImport(imports, fromImport[1].split(".")[0], "python", bindings);
      continue;
    }

    const importStatement = line.match(/^\s*import\s+([^#;]+)/);
    if (!importStatement) continue;
    for (const item of importStatement[1].split(",")) {
      const [moduleName, alias] = item.trim().split(/\s+as\s+/i);
      if (!/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(moduleName || "")) {
        continue;
      }
      addImport(imports, moduleName.split(".")[0], "python", [
        alias || moduleName.split(".")[0],
      ]);
    }
  }

  return [...imports.values()];
}

function importedBindings(clause) {
  return clause
    .replace(/^\s*type\s+/, "")
    .replace(/[{}*]/g, "")
    .split(",")
    .map((part) => part.trim().split(/\s+as\s+/i).pop())
    .map((name) => name.trim())
    .filter((name) => /^[A-Za-z_$][\w$]*$/.test(name) && name !== "type");
}

function javascriptImports(code, ecosystem) {
  const imports = new Map();
  const codeMask = maskCommentsAndStrings(code, "javascript");
  const statements = [
    ...code.matchAll(
      /^\s*import\s+([\w$*{},\s]+?)\s+from\s*["']([^"']+)["']/gm
    ),
    ...code.matchAll(
      /^\s*export\s+(?:\*|\{[\w$,\s]+\})\s+from\s*["']([^"']+)["']/gm
    ),
  ];

  for (const match of statements) {
    const isImport = /^\s*import\b/.test(codeMask.slice(match.index));
    const isExport = /^\s*export\b/.test(codeMask.slice(match.index));
    if (!isImport && !isExport) continue;
    const specifier = match[2] || match[1];
    const clause = match[2] ? match[1] : "";
    const bindings = clause ? importedBindings(clause) : [];
    addImport(imports, specifier, ecosystem, bindings);
  }

  const bareImports = [
    ...code.matchAll(/^\s*import\s*["']([^"']+)["']/gm),
    ...code.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
    ...code.matchAll(/\brequire\s*\(\s*["']([^"']+)["']\s*\)/g),
  ];
  for (const match of bareImports) {
    const isImport = /^\s*import\b/.test(codeMask.slice(match.index));
    const isRequire = /^\s*require\b/.test(codeMask.slice(match.index));
    if (!isImport && !isRequire) continue;
    addImport(imports, match[1], ecosystem);
  }

  return [...imports.values()];
}

function javaImports(code) {
  const imports = new Map();
  const codeMask = maskCommentsAndStrings(code, "java");
  for (const match of codeMask.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+)(?:\.\*)?;/gm)) {
    const qualifiedName = match[1];
    const binding = qualifiedName.split(".").pop();
    addImport(imports, qualifiedName, "java", [binding]);
  }
  return [...imports.values()];
}

function cppImports(code) {
  const imports = new Map();
  const codeMask = maskCommentsAndStrings(code, "cpp");
  for (const match of codeMask.matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)) {
    const header = match[1];
    if (match[0].includes('"')) continue;
    const headerName = header.split("/").pop().replace(/\.[^.]+$/, "");
    addImport(
      imports,
      header,
      "cpp",
      CPP_HEADER_SYMBOLS[headerName] || [headerName]
    );
  }
  return [...imports.values()];
}

function getSourceImports(code, language) {
  const normalized = normalizeLanguage(language);
  if (normalized === "python") return pythonImports(code);
  if (normalized === "javascript" || normalized === "typescript") {
    return javascriptImports(code, "npm");
  }
  if (normalized === "java") return javaImports(code);
  if (normalized === "cpp") return cppImports(code);
  return [];
}

function packageNameFromSpecifier(specifier) {
  if (specifier.startsWith("@")) return specifier.split("/").slice(0, 2).join("/");
  return specifier.split("/")[0];
}

function pythonPackageName(moduleName) {
  return PYTHON_DISTRIBUTIONS.get(moduleName) || moduleName;
}

function normalizePackageName(name, ecosystem) {
  return ecosystem === "python"
    ? name.toLowerCase().replace(/[-_.]+/g, "-")
    : name.toLowerCase();
}

function parsePythonRequirement(line) {
  const match = line.match(
    /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[.*?\])?\s*(?:[<>=!~;@]|$)/
  );
  return match?.[1] || null;
}

function parsePackageJson(content, filePath) {
  const manifest = JSON.parse(content);
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new Error("package.json must contain a JSON object.");
  }
  const dependencies = [];
  for (const section of [
    "dependencies",
    "devDependencies",
    "optionalDependencies",
    "peerDependencies",
  ]) {
    const values = manifest[section];
    if (!values || typeof values !== "object" || Array.isArray(values)) continue;
    for (const name of Object.keys(values)) {
      dependencies.push({ name, ecosystem: "npm", declaredIn: filePath, section });
    }
  }
  return dependencies;
}

function parseRequirements(content, filePath) {
  const dependencies = [];
  let hasUnparsedEntries = false;
  for (const rawLine of content.split(/\r\n|\n|\r/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line) continue;
    const name = parsePythonRequirement(line);
    if (!name) {
      hasUnparsedEntries = true;
      continue;
    }
    dependencies.push({
      name,
      ecosystem: "python",
      declaredIn: filePath,
      section: "requirements",
    });
  }
  return {
    dependencies,
    warnings: hasUnparsedEntries
      ? [`${filePath} contains requirement lines that could not be identified; included files and VCS URLs are not followed.`]
      : [],
  };
}

function parsePyproject(content, filePath) {
  const dependencies = [];
  const lines = content.split(/\r\n|\n|\r/);
  let section = "";
  let arrayBuffer = "";

  for (const line of lines) {
    const sectionMatch = line.match(/^\s*\[([^\]]+)\]\s*(?:#.*)?$/);
    if (sectionMatch) {
      section = sectionMatch[1].trim();
      arrayBuffer = "";
      continue;
    }
    const projectSection =
      section === "project" || section === "project.optional-dependencies";
    const poetrySection =
      /^tool\.poetry(?:\.group\.[^.]+)?\.dependencies$/.test(section);
    if (!projectSection && !poetrySection) {
      continue;
    }
    const isArrayEntry = projectSection
      ? /^\s*(?:dependencies|[A-Za-z0-9_-]+)\s*=\s*\[/.test(line)
      : false;
    if (projectSection && !isArrayEntry && !arrayBuffer) continue;
    arrayBuffer += `${line}\n`;
    if (arrayBuffer.includes("[") && !arrayBuffer.includes("]")) continue;
    const entries = arrayBuffer.matchAll(/["']([^"']+)["']/g);
    for (const entry of entries) {
      const name = parsePythonRequirement(entry[1]);
      if (name && name.toLowerCase() !== "python") {
        dependencies.push({
          name,
          ecosystem: "python",
          declaredIn: filePath,
          section,
        });
      }
    }
    if (!projectSection && !arrayBuffer.includes("[") && !arrayBuffer.includes("]")) {
      const key = arrayBuffer.match(/^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*=/);
      if (key && key[1].toLowerCase() !== "python") {
        dependencies.push({
          name: key[1],
          ecosystem: "python",
          declaredIn: filePath,
          section,
        });
      }
    }
    arrayBuffer = "";
  }
  return dependencies;
}

function parseCargoToml(content, filePath) {
  const dependencies = [];
  let section = "";
  for (const line of content.split(/\r\n|\n|\r/)) {
    const sectionMatch = line.match(/^\s*\[([^\]]+)\]\s*(?:#.*)?$/);
    if (sectionMatch) {
      section = sectionMatch[1].trim();
      continue;
    }
    if (!["dependencies", "dev-dependencies", "build-dependencies"].includes(section)) {
      continue;
    }
    const entry = line.match(/^\s*([A-Za-z0-9_-]+)\s*=/);
    if (entry) {
      dependencies.push({
        name: entry[1],
        ecosystem: "cargo",
        declaredIn: filePath,
        section,
      });
    }
  }
  return dependencies;
}

function parseGoMod(content, filePath) {
  const dependencies = [];
  let inRequireBlock = false;
  for (const line of content.split(/\r\n|\n|\r/)) {
    const cleanLine = line.replace(/\/\/.*$/, "").trim();
    if (!cleanLine) continue;
    if (/^require\s*\(/.test(cleanLine)) {
      inRequireBlock = true;
      continue;
    }
    if (inRequireBlock && cleanLine === ")") {
      inRequireBlock = false;
      continue;
    }
    const entry = cleanLine.match(/^(?:require\s+)?([A-Za-z0-9._~/-]+)\s+v[^\s]+/);
    if (entry && (inRequireBlock || cleanLine.startsWith("require "))) {
      dependencies.push({
        name: entry[1],
        ecosystem: "go",
        declaredIn: filePath,
        section: "require",
      });
    }
  }
  return dependencies;
}

function parsePomXml(content, filePath) {
  const dependencies = [];
  const xml = content.replace(/<!--[\s\S]*?-->/g, "");
  for (const block of xml.matchAll(/<dependency\b[^>]*>([\s\S]*?)<\/dependency>/gi)) {
    const groupId = block[1].match(/<groupId>\s*([^<]+)\s*<\/groupId>/i)?.[1];
    const artifactId = block[1].match(/<artifactId>\s*([^<]+)\s*<\/artifactId>/i)?.[1];
    if (groupId && artifactId) {
      dependencies.push({
        name: `${groupId.trim()}:${artifactId.trim()}`,
        ecosystem: "maven",
        declaredIn: filePath,
        section: "dependency",
      });
    }
  }
  return dependencies;
}

function manifestName(filePath) {
  return String(filePath).split(/[\\/]/).pop().toLowerCase();
}

export function parseDependencyManifests(manifestFiles = []) {
  if (!Array.isArray(manifestFiles) || manifestFiles.length > MAX_MANIFEST_FILES) {
    throw new Error(`Select no more than ${MAX_MANIFEST_FILES} dependency files.`);
  }

  let totalChars = 0;
  const dependencies = [];
  const warnings = [];

  for (const file of manifestFiles) {
    if (
      !file ||
      typeof file.path !== "string" ||
      typeof file.content !== "string"
    ) {
      warnings.push("A selected dependency file could not be read.");
      continue;
    }
    const filePath = file.path.slice(0, 300);
    if (file.content.length > MAX_MANIFEST_FILE_CHARS) {
      warnings.push(`${filePath} was skipped because it exceeds 20,000 characters.`);
      continue;
    }
    totalChars += file.content.length;
    if (totalChars > MAX_MANIFEST_TOTAL_CHARS) {
      throw new Error("Selected dependency files exceed the 32,000 character limit.");
    }

    const name = manifestName(filePath);
    const parsers = {
      "package.json": parsePackageJson,
      "requirements.txt": parseRequirements,
      "pyproject.toml": parsePyproject,
      "cargo.toml": parseCargoToml,
      "go.mod": parseGoMod,
      "pom.xml": parsePomXml,
    };
    const parser = parsers[name];
    if (!parser) {
      warnings.push(`${filePath} is not a supported dependency manifest.`);
      continue;
    }
    try {
      const parsed = parser(file.content, filePath);
      if (Array.isArray(parsed)) {
        dependencies.push(...parsed);
      } else {
        dependencies.push(...parsed.dependencies);
        warnings.push(...parsed.warnings);
      }
    } catch {
      warnings.push(`${filePath} could not be parsed confidently.`);
    }
  }

  return { dependencies, warnings };
}

function importedUsageSymbols(code, bindings, ecosystem) {
  const symbols = new Set();
  for (const binding of bindings) {
    const escaped = binding.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const occurrences = code.match(new RegExp(`\\b${escaped}\\b`, "g")) || [];
    if (occurrences.length < (ecosystem === "cpp" ? 1 : 2)) continue;
    symbols.add(binding);
    const memberPattern = new RegExp(
      `\\b${escaped}\\s*\\.\\s*([A-Za-z_$][\\w$]*)`,
      "g"
    );
    for (const match of code.matchAll(memberPattern)) symbols.add(match[1]);
  }
  return [...symbols];
}

function findDeclaration(imported, declarations) {
  const importName =
    imported.ecosystem === "python"
      ? pythonPackageName(imported.name)
      : imported.ecosystem === "npm"
        ? packageNameFromSpecifier(imported.name)
        : imported.name;
  const normalized = normalizePackageName(importName, imported.ecosystem);
  return declarations.find(
    (dependency) =>
      dependency.ecosystem === imported.ecosystem &&
      normalizePackageName(dependency.name, dependency.ecosystem) === normalized
  );
}

function classifyImport(imported, declaration) {
  if (imported.ecosystem === "python") {
    if (PYTHON_STDLIB.has(imported.name)) return "built-in";
    if (declaration || PYTHON_DISTRIBUTIONS.has(imported.name) || COMMON_EXTERNALS.has(imported.name)) {
      return "external";
    }
    return "uncertain";
  }
  if (imported.ecosystem === "npm") {
    const specifier = imported.name;
    if (
      specifier.startsWith("node:") ||
      NODE_BUILTINS.has(specifier) ||
      NODE_BUILTINS.has(specifier.replace(/^node:/, ""))
    ) {
      return "built-in";
    }
    if (/^(?:\.{1,2}\/|\/|#|@\/)/.test(specifier)) return "local";
    if (declaration || COMMON_EXTERNALS.has(packageNameFromSpecifier(specifier))) {
      return "external";
    }
    return "uncertain";
  }
  if (imported.ecosystem === "cpp") {
    return CPP_STDLIB.has(imported.name) ? "built-in" : "uncertain";
  }
  if (imported.ecosystem === "java") {
    return imported.name.startsWith("java.") ? "built-in" : "uncertain";
  }
  return "uncertain";
}

function getInstallCommand(ecosystem, name) {
  if (ecosystem === "npm") return `npm install ${packageNameFromSpecifier(name)}`;
  if (ecosystem === "python") {
    return `pip install ${pythonPackageName(name)}`;
  }
  if (ecosystem === "cargo") return `cargo add ${name}`;
  if (ecosystem === "go") return `go get ${name}`;
  return "";
}

function dependencyKind(ecosystem, name, classification) {
  if (classification === "built-in") return "built-in module";
  if (classification === "uncertain") return "uncertain dependency";
  const packageName =
    ecosystem === "npm" ? packageNameFromSpecifier(name) : name.toLowerCase();
  return FRAMEWORK_NAMES.has(packageName) ? "framework" : "external library/package";
}

export function collectLibraryTargets(code, language, manifestFiles = []) {
  const { dependencies, warnings } = parseDependencyManifests(manifestFiles);
  const imported = getSourceImports(code, language);
  const targets = [];

  for (const item of imported) {
    const declaration = findDeclaration(item, dependencies);
    const classification = classifyImport(item, declaration);
    if (classification === "local") continue;
    targets.push({
      name: item.name,
      ecosystem: item.ecosystem,
      classification,
      kind: dependencyKind(item.ecosystem, item.name, classification),
      source: declaration ? "imported and declared" : "imported in submitted code",
      declaredIn: declaration?.declaredIn || "",
      section: declaration?.section || "",
      bindings: item.bindings,
      usedSymbols: importedUsageSymbols(code, item.bindings, item.ecosystem),
      installCommand:
        classification === "external" && !declaration
          ? getInstallCommand(item.ecosystem, item.name)
          : "",
    });
  }

  for (const dependency of dependencies) {
    const alreadyIncluded = targets.some(
      (item) =>
        item.ecosystem === dependency.ecosystem &&
        normalizePackageName(item.name, item.ecosystem) ===
          normalizePackageName(dependency.name, dependency.ecosystem)
    );
    if (alreadyIncluded) continue;
    targets.push({
      name: dependency.name,
      ecosystem: dependency.ecosystem,
      classification: "external",
      kind: dependencyKind(dependency.ecosystem, dependency.name, "external"),
      source: "declared in dependency manifest; not observed in submitted code",
      declaredIn: dependency.declaredIn,
      section: dependency.section,
      bindings: [],
      usedSymbols: [],
      installCommand: "",
    });
  }

  return { targets, warnings };
}
