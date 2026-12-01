"use client";

const KEYWORDS_BY_LANG = {
  javascript: new Set([
    "async", "await", "break", "case", "catch", "class", "const", "continue",
    "default", "delete", "do", "else", "export", "extends", "false", "finally",
    "for", "from", "function", "if", "import", "in", "instanceof", "let", "new",
    "null", "of", "return", "static", "super", "switch", "this", "throw", "true",
    "try", "typeof", "undefined", "var", "void", "while", "yield",
  ]),
  typescript: new Set([
    "abstract", "any", "as", "async", "await", "boolean", "break", "case",
    "catch", "class", "const", "continue", "declare", "default", "do", "else",
    "enum", "export", "extends", "false", "finally", "for", "from", "function",
    "if", "implements", "import", "in", "interface", "is", "keyof", "let",
    "namespace", "never", "new", "null", "number", "object", "private",
    "protected", "public", "readonly", "return", "static", "string", "super",
    "switch", "this", "throw", "true", "try", "type", "typeof", "undefined",
    "unknown", "var", "void", "while",
  ]),
  python: new Set([
    "and", "as", "assert", "async", "await", "break", "class", "continue",
    "def", "del", "elif", "else", "except", "False", "finally", "for", "from",
    "global", "if", "import", "in", "is", "lambda", "None", "nonlocal", "not",
    "or", "pass", "raise", "return", "True", "try", "while", "with", "yield",
  ]),
  cpp: new Set([
    "auto", "bool", "break", "case", "catch", "char", "class", "const",
    "constexpr", "continue", "default", "delete", "do", "double", "else",
    "enum", "explicit", "extern", "false", "float", "for", "friend", "goto",
    "if", "include", "inline", "int", "long", "namespace", "new", "nullptr",
    "operator", "private", "protected", "public", "return", "short", "signed",
    "sizeof", "static", "struct", "switch", "template", "this", "throw",
    "true", "try", "typedef", "typename", "unsigned", "using", "virtual",
    "void", "volatile", "while",
  ]),
  java: new Set([
    "abstract", "boolean", "break", "byte", "case", "catch", "char", "class",
    "const", "continue", "default", "do", "double", "else", "enum", "extends",
    "false", "final", "finally", "float", "for", "if", "implements", "import",
    "instanceof", "int", "interface", "long", "new", "null", "package",
    "private", "protected", "public", "return", "short", "static", "super",
    "switch", "synchronized", "this", "throw", "throws", "true", "try", "var",
    "void", "while",
  ]),
};

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Tokenize a single line of code into safe HTML spans for lightweight syntax highlighting.
 */
export function highlightCodeToHtml(code, language = "javascript") {
  if (!code) return "";
  const keywords = KEYWORDS_BY_LANG[language] || KEYWORDS_BY_LANG.javascript;
  const isPython = language === "python";

  const tokenRegex = isPython
    ? /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b(?=\s*\()|\b([A-Za-z_]\w*)\b/gm
    : /(\/\/.*$|\/\*[\s\S]*?\*\/|#\s*include\b.*$)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b(?=\s*\()|\b([A-Za-z_]\w*)\b/gm;

  let result = "";
  let lastIndex = 0;

  for (const match of code.matchAll(tokenRegex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      result += escapeHtml(code.slice(lastIndex, idx));
    }

    const [full, cmt, str, num, fnCall, ident] = match;
    if (cmt) {
      result += `<span class="tok-cmt">${escapeHtml(cmt)}</span>`;
    } else if (str) {
      result += `<span class="tok-str">${escapeHtml(str)}</span>`;
    } else if (num) {
      result += `<span class="tok-num">${escapeHtml(num)}</span>`;
    } else if (fnCall) {
      if (keywords.has(fnCall)) {
        result += `<span class="tok-kw">${escapeHtml(fnCall)}</span>`;
      } else {
        result += `<span class="tok-fn">${escapeHtml(fnCall)}</span>`;
      }
    } else if (ident) {
      if (keywords.has(ident)) {
        result += `<span class="tok-kw">${escapeHtml(ident)}</span>`;
      } else if (/^[A-Z][A-Za-z0-9_]*$/.test(ident)) {
        result += `<span class="tok-type">${escapeHtml(ident)}</span>`;
      } else {
        result += escapeHtml(ident);
      }
    } else {
      result += escapeHtml(full);
    }

    lastIndex = idx + full.length;
  }

  if (lastIndex < code.length) {
    result += escapeHtml(code.slice(lastIndex));
  }

  return result;
}
