"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  Clipboard,
  FileCode2,
  FileUp,
  Loader2,
  Package,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeEditor } from "./code-editor";

const SUPPORTED_MANIFESTS = new Set([
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "cargo.toml",
  "go.mod",
  "pom.xml",
]);
const IGNORED_DIRECTORY_NAMES = new Set([
  ".git",
  ".next",
  "build",
  "dist",
  "node_modules",
  "target",
  "venv",
  ".venv",
]);

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Copied to clipboard");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copy}
      disabled={!value}
      className="h-8 gap-1.5 text-xs"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Clipboard className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

function ErrorMessage({ message }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

function LoadingCard({ label }) {
  return (
    <Card className="flex min-h-72 items-center justify-center">
      <CardContent className="p-8 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-sm font-medium">{label}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Your code is being analyzed on the server and is not executed.
        </p>
      </CardContent>
    </Card>
  );
}

function ExplanationResults({ explanation }) {
  const copyValue = useMemo(() => {
    if (!explanation) return "";
    const lines = explanation.lines
      .map(
        (line) =>
          `${line.lineNumber}. ${line.code}\n   ${line.explanation}\n   Purpose: ${line.purpose}`
      )
      .join("\n\n");
    return [
      `Summary\n${explanation.summary}`,
      `Execution flow\n${explanation.executionFlow.join("\n")}`,
      `Input and output\n${explanation.inputOutput}`,
      `Important concepts\n${explanation.importantConcepts.join(", ") || "None identified"}`,
      `Complexity\nTime: ${explanation.complexity.time}\nSpace: ${explanation.complexity.space}\n${explanation.complexity.reasoning}`,
      `Line-by-line explanation\n${lines}`,
    ].join("\n\n");
  }, [explanation]);

  if (!explanation) {
    return (
      <Card className="flex min-h-72 items-center justify-center border-dashed bg-card/60">
        <CardContent className="max-w-sm p-8 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-primary/80" />
          <h3 className="mt-4 text-base font-semibold">Your walkthrough will appear here</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Submit code to get an aligned, line-by-line explanation with an execution overview.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 sm:p-5">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-primary" />
              Code walkthrough
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {explanation.lines.length} source lines explained in order.
            </p>
          </div>
          <CopyButton value={copyValue} label="Copy explanation" />
        </CardHeader>
      </Card>

      {explanation.status !== "complete" && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {explanation.message || "Some code could not be confidently explained. Uncertain lines are marked below."}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <section>
            <h3 className="text-sm font-semibold">Overall summary</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{explanation.summary}</p>
          </section>
          <section>
            <h3 className="text-sm font-semibold">Program execution flow</h3>
            <ol className="mt-2 list-inside list-decimal space-y-1 text-sm leading-relaxed text-muted-foreground">
              {explanation.executionFlow.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}
            </ol>
          </section>
          <section>
            <h3 className="text-sm font-semibold">Input and output</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{explanation.inputOutput}</p>
          </section>
          <section>
            <h3 className="text-sm font-semibold">Important concepts</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {explanation.importantConcepts.length ? explanation.importantConcepts.map((concept) => (
                <Badge key={concept} variant="outline">{concept}</Badge>
              )) : <span className="text-sm text-muted-foreground">No specific concepts identified.</span>}
            </div>
          </section>
          <section>
            <h3 className="text-sm font-semibold">Complexity</h3>
            <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">Time</dt><dd className="mt-1">{explanation.complexity.time}</dd></div>
              <div className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">Space</dt><dd className="mt-1">{explanation.complexity.space}</dd></div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">{explanation.complexity.reasoning}</p>
            </dl>
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
          <CardTitle className="text-base">Line-by-line explanation</CardTitle>
          <p className="text-xs text-muted-foreground">Expand a line to view its purpose, names, and concepts.</p>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-2 sm:p-5 sm:pt-2">
          {explanation.lines.map((line) => (
            <details key={line.lineNumber} className="group rounded-lg border bg-muted/10 open:bg-muted/20">
              <summary className="grid cursor-pointer list-none grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-3 p-3 [&::-webkit-details-marker]:hidden">
                <span className="pt-0.5 text-right font-mono text-xs text-muted-foreground">{line.lineNumber}</span>
                <span className="min-w-0 space-y-1.5">
                  <code className="block overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs text-foreground">
                    {line.code || "(blank line)"}
                  </code>
                  <span className="block text-xs leading-relaxed text-muted-foreground">{line.explanation}</span>
                </span>
              </summary>
              <div className="space-y-3 border-t px-3 py-3 pl-[4.25rem] text-xs leading-relaxed">
                <p><span className="font-medium text-foreground">Purpose:</span> <span className="text-muted-foreground">{line.purpose}</span></p>
                <p><span className="font-medium text-foreground">Important names:</span> <span className="text-muted-foreground">{line.importantNames.join(", ") || "None identified"}</span></p>
                <p><span className="font-medium text-foreground">Concepts:</span> <span className="text-muted-foreground">{line.concepts.join(", ") || "None identified"}</span></p>
                {line.confidence === "low" && <Badge variant="outline" className="border-amber-500/30 text-amber-500">Uncertain explanation</Badge>}
              </div>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function ExplainCodeView({
  code,
  language,
  explanation,
  error,
  isLoading,
  fontSize,
  onCodeChange,
  onLanguageChange,
  onExplain,
}) {
  return (
    <div className="mx-auto max-w-375 space-y-5">
      <div>
        <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          BugMaffia Learning Assistant
        </Badge>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Explain code, line by line</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Learn what each line does, how the program flows, and which concepts it uses. Submitted code is never executed or changed.
        </p>
      </div>
      <ErrorMessage message={error} />
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2">
        <section aria-label="Original code editor" className="min-w-0">
          <CodeEditor
            code={code}
            language={language}
            onCodeChange={onCodeChange}
            onLanguageChange={onLanguageChange}
            onAnalyze={onExplain}
            isLoading={isLoading}
            fontSize={fontSize}
            actionLabel="Explain Code"
            loadingLabel="Explaining Code..."
          />
        </section>
        <section aria-label="Line-by-line code explanation" className="min-w-0">
          {isLoading ? <LoadingCard label="Preparing your beginner-friendly walkthrough..." /> : <ExplanationResults explanation={explanation} />}
        </section>
      </div>
    </div>
  );
}

function ManifestPicker({ manifestFiles, onFilesChange }) {
  const inputRef = useRef(null);
  const directoryInputRef = useRef(null);

  const handleSelection = async (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    const candidates = selected.filter((file) => {
      const path = file.webkitRelativePath || file.name;
      const segments = path.split(/[\\/]/);
      const basename = segments[segments.length - 1].toLowerCase();
      return (
        SUPPORTED_MANIFESTS.has(basename) &&
        !segments.slice(0, -1).some((segment) => IGNORED_DIRECTORY_NAMES.has(segment.toLowerCase()))
      );
    });

    if (!candidates.length) {
      onFilesChange([]);
      toast.error("No supported dependency files were found in that selection.");
      return;
    }
    if (candidates.length > 20) {
      onFilesChange([]);
      toast.error("Select a folder with no more than 20 dependency files.");
      return;
    }

    try {
      let totalChars = 0;
      let totalBytes = 0;
      const contents = [];
      for (const file of candidates) {
        if (file.size > 32_000) {
          throw new Error(`${file.name} exceeds the 32,000 byte upload limit.`);
        }
        const content = await file.text();
        if (content.length > 20_000) {
          throw new Error(`${file.name} exceeds the 20,000 character file limit.`);
        }
        totalChars += content.length;
        totalBytes += file.size;
        if (totalChars > 32_000 || totalBytes > 32_000) {
          throw new Error("Selected dependency files exceed the 32,000 character or byte limit.");
        }
        contents.push({
          path: file.webkitRelativePath || file.name,
          content,
        });
      }
      onFilesChange(contents);
      toast.success(`Loaded ${contents.length} dependency file${contents.length === 1 ? "" : "s"} into temporary memory.`);
    } catch (error) {
      onFilesChange([]);
      toast.error(error.message || "Could not read the selected dependency files.");
    }
  };

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <FileCode2 className="mt-0.5 h-4 w-4 text-primary" />
          <div>
            <p className="text-sm font-medium">Optional project dependency files</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Choose a project folder or select manifests directly. Only supported manifests are sent for parsing; node_modules and build folders are skipped. Files are not saved in browser storage or a database.
            </p>
            {manifestFiles.length > 0 && (
              <p className="mt-2 text-xs text-primary">{manifestFiles.length} manifest file{manifestFiles.length === 1 ? "" : "s"} ready</p>
            )}
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".json,.txt,.toml,.mod,.xml"
          onChange={handleSelection}
          className="hidden"
          aria-label="Select dependency manifests"
        />
        <input
          ref={directoryInputRef}
          type="file"
          multiple
          accept=".json,.txt,.toml,.mod,.xml"
          webkitdirectory=""
          onChange={handleSelection}
          className="hidden"
          aria-label="Select a project folder"
        />
        <div className="flex shrink-0 gap-2">
          {manifestFiles.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onFilesChange([])}>
              Clear files
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => directoryInputRef.current?.click()}>
            <FileUp className="h-3.5 w-3.5" />
            Choose folder
          </Button>
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => inputRef.current?.click()}>
            <FileUp className="h-3.5 w-3.5" />
            Select files
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function LibraryResults({ analysis }) {
  if (!analysis) {
    return (
      <Card className="flex min-h-72 items-center justify-center border-dashed bg-card/60">
        <CardContent className="max-w-sm p-8 text-center">
          <Package className="mx-auto h-10 w-10 text-primary/80" />
          <h3 className="mt-4 text-base font-semibold">Your dependency map will appear here</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Analyze imports in a snippet, or select a project folder to inspect supported dependency manifests.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-primary" />
            Library analysis
          </CardTitle>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.summary}</p>
        </CardHeader>
      </Card>
      {analysis.warnings?.map((warning, index) => (
        <Alert key={`${index}-${warning}`}>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      ))}
      {!analysis.dependencies.length ? (
        <Card><CardContent className="p-5 text-sm text-muted-foreground">No supported imports or dependency declarations were found.</CardContent></Card>
      ) : analysis.dependencies.map((dependency) => (
        <Card key={`${dependency.ecosystem}:${dependency.name}:${dependency.source}`}>
          <CardContent className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="break-all font-mono text-sm font-semibold">{dependency.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{dependency.ecosystem}</p>
              </div>
              <Badge variant="outline" className={
                dependency.classification === "uncertain"
                  ? "border-amber-500/30 text-amber-500"
                  : dependency.classification === "built-in"
                    ? "border-blue-500/30 text-blue-400"
                    : "border-primary/30 text-primary"
              }>
                {dependency.kind === "framework"
                  ? "Framework · external"
                  : dependency.classification === "built-in"
                    ? "Built-in module"
                    : dependency.classification === "external"
                      ? "External library/package"
                      : "Uncertain identity"}
              </Badge>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{dependency.what}</p>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-medium text-foreground">Why it appears</dt><dd className="mt-1 leading-relaxed text-muted-foreground">{dependency.purpose}</dd></div>
              <div><dt className="text-xs font-medium text-foreground">Main functionality</dt><dd className="mt-1 leading-relaxed text-muted-foreground">{dependency.functionality}</dd></div>
              <div><dt className="text-xs font-medium text-foreground">Source</dt><dd className="mt-1 leading-relaxed text-muted-foreground">{dependency.source}{dependency.declaredIn ? ` (${dependency.declaredIn}, ${dependency.section})` : ""}</dd></div>
              <div><dt className="text-xs font-medium text-foreground">Symbols used in inspected code</dt><dd className="mt-1 break-words leading-relaxed text-muted-foreground">{dependency.importantSymbols.join(", ") || "No imported symbols could be confirmed from this snippet."}</dd></div>
            </dl>
            {dependency.installCommand && (
              <div>
                <p className="text-xs font-medium">Install only if this imported package is missing</p>
                <code className="mt-1 block overflow-x-auto rounded-md border bg-muted/20 p-2 font-mono text-xs">{dependency.installCommand}</code>
              </div>
            )}
            {dependency.example && (
              <div>
                <p className="text-xs font-medium">Small usage example</p>
                <pre className="mt-1 max-h-40 overflow-auto rounded-md border bg-[hsl(var(--editor-bg))] p-3 font-mono text-xs leading-relaxed">{dependency.example}</pre>
              </div>
            )}
            {dependency.confidence === "low" && (
              <p className="rounded-md border border-amber-500/20 bg-amber-500/5 p-2 text-xs leading-relaxed text-amber-500">
                {dependency.limitation || "The dependency purpose could not be determined confidently from the inspected source."}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function LibraryAnalysisView({
  code,
  language,
  analysis,
  error,
  isLoading,
  fontSize,
  onCodeChange,
  onLanguageChange,
  onAnalyze,
  onInputsChange,
}) {
  const [manifestFiles, setManifestFiles] = useState([]);
  const canAnalyze = Boolean(code.trim() || manifestFiles.length);

  const analyze = () => onAnalyze(manifestFiles);
  const updateManifestFiles = (files) => {
    setManifestFiles(files);
    onInputsChange?.();
  };

  return (
    <div className="mx-auto max-w-375 space-y-5">
      <div>
        <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 text-primary">
          <Package className="h-3.5 w-3.5" />
          Dependency explorer
        </Badge>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Library analysis</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Separate imports actually seen in the submitted code from dependencies merely declared in project files. Uncertain identities are labeled rather than guessed.
        </p>
      </div>
      <ManifestPicker manifestFiles={manifestFiles} onFilesChange={updateManifestFiles} />
      <ErrorMessage message={error} />
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2">
        <section aria-label="Source code and dependency input" className="min-w-0">
          <CodeEditor
            code={code}
            language={language}
            onCodeChange={onCodeChange}
            onLanguageChange={onLanguageChange}
            onAnalyze={analyze}
            isLoading={isLoading}
            fontSize={fontSize}
            actionLabel="Analyze Libraries"
            loadingLabel="Analyzing Libraries..."
            canAnalyze={canAnalyze}
          />
        </section>
        <section aria-label="Detected libraries and dependencies" className="min-w-0">
          {isLoading ? <LoadingCard label="Checking imports and declared dependency files..." /> : <LibraryResults analysis={analysis} />}
        </section>
      </div>
    </div>
  );
}
