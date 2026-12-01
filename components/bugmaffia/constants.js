export const SUPPORTED_LANGUAGES = [
  { value: "javascript", label: "JavaScript", ext: "js", badge: "JS" },
  { value: "python", label: "Python", ext: "py", badge: "PY" },
  { value: "cpp", label: "C++", ext: "cpp", badge: "C++" },
  { value: "java", label: "Java", ext: "java", badge: "JAVA" },
  { value: "typescript", label: "TypeScript", ext: "ts", badge: "TS" },
];

export const EXTENSION_TO_LANGUAGE = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  py: "python",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  h: "cpp",
  java: "java",
  ts: "typescript",
  tsx: "typescript",
};


export function getLanguageLabel(lang) {
  return (
    SUPPORTED_LANGUAGES.find((item) => item.value === lang)?.label ||
    lang ||
    "Code"
  );
}

export function getQualitySeverity(score) {
  if (score >= 8) {
    return {
      label: "Passed",
      tone: "passed",
      badgeClass:
        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      barClass: "bg-emerald-500",
    };
  }
  if (score >= 6) {
    return {
      label: "Warning",
      tone: "warning",
      badgeClass:
        "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
      barClass: "bg-orange-500",
    };
  }
  return {
    label: "Critical",
    tone: "critical",
    badgeClass:
      "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
    barClass: "bg-red-500",
  };
}
