import fs from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";

const roots = ["app", "components", "lib", "test"];
const configFiles = ["next.config.mjs", "eslint.config.mjs"];

function getFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return getFiles(fullPath);
    return /\.(js|jsx|mjs)$/.test(entry.name) ? [fullPath] : [];
  });
}

const files = [
  ...roots.flatMap(getFiles),
  ...configFiles,
];

const eslint = new ESLint();
let errorCount = 0;

for (const file of files) {
  const [result] = await eslint.lintFiles([file]);
  errorCount += result.errorCount;
  if (result.messages.length > 0) {
    const formatter = await eslint.loadFormatter("stylish");
    console.log(await formatter.format([result]));
  }
}

process.exitCode = errorCount > 0 ? 1 : 0;
