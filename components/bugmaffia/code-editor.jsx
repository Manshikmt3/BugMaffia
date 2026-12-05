"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  FileUp,
  Loader2,
  Play,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EXTENSION_TO_LANGUAGE,
  SUPPORTED_LANGUAGES,
} from "./constants";
import { highlightCodeToHtml } from "./syntax-highlight";

export function CodeEditor({
  code,
  language,
  onCodeChange,
  onLanguageChange,
  onAnalyze,
  isLoading,
  fontSize = 14,
  actionLabel = "Analyze Code",
  loadingLabel = "Analyzing Code...",
  canAnalyze: canAnalyzeOverride,
}) {
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const preRef = useRef(null);
  const gutterRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const canAnalyze = canAnalyzeOverride ?? Boolean(code.trim());

  useLayoutEffect(() => {
    const pendingSelection = pendingSelectionRef.current;
    if (!pendingSelection || !textareaRef.current) return;

    textareaRef.current.setSelectionRange(
      pendingSelection.start,
      pendingSelection.end
    );
    pendingSelectionRef.current = null;
  }, [code]);

  const lines = useMemo(() => {
    const count = Math.max(1, code.split("\n").length);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [code]);

  const highlightedHtml = useMemo(
    () => highlightCodeToHtml(code, language) + (code.endsWith("\n") ? " " : ""),
    [code, language]
  );

  const handleScroll = () => {
    if (!textareaRef.current) return;
    const { scrollTop, scrollLeft } = textareaRef.current;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!isLoading && code.trim()) {
        onAnalyze();
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + "  " + code.slice(end);
      pendingSelectionRef.current = { start: start + 2, end: start + 2 };
      onCodeChange(next);
    }
  };

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Code copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  const handleClear = () => {
    onCodeChange("");
    toast.info("Editor cleared");
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100_000) {
      toast.error("File is too large (max 100 KB)");
      e.target.value = "";
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext && EXTENSION_TO_LANGUAGE[ext]) {
      onLanguageChange(EXTENSION_TO_LANGUAGE[ext]);
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      if (content.length > 10_000) {
        toast.error("File is too long (max 10,000 characters)");
        return;
      }
      onCodeChange(content);
      toast.success(`Loaded ${file.name}`);
    };
    reader.onerror = () => toast.error("Failed to read file");
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border bg-card">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground sm:flex">
            <Code2 className="h-3.5 w-3.5" />
            <span>Source</span>
          </div>
          <Select value={language} onValueChange={onLanguageChange}>
            <SelectTrigger className="h-8 w-36 bg-background text-xs font-medium">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <SelectItem key={lang.value} value={lang.value}>
                  {lang.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.jsx,.ts,.tsx,.py,.cpp,.cc,.cxx,.hpp,.h,.java,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            title="Upload source file"
          >
            <FileUp className="mr-1.5 h-3.5 w-3.5" />
            Upload
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={!code}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClear}
            disabled={!code || isLoading}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Clear
          </Button>
        </div>
      </div>

      <div className="flex justify-end border-b bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground sm:px-4">
        <span>Ctrl/Cmd + Enter to run</span>
      </div>

      {/* Code Editor Surface with Line Numbers + Syntax Highlighting */}
      <div
        className="relative flex min-h-85 flex-1 overflow-hidden bg-[hsl(var(--editor-bg))] lg:min-h-115"
        style={{ fontSize: `${fontSize}px`, lineHeight: "1.6" }}
      >
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden border-r bg-[hsl(var(--editor-gutter))] px-3 py-3 text-right font-mono text-xs text-muted-foreground/70"
          style={{ lineHeight: "1.6", minWidth: "3rem" }}
        >
          {lines.map((line) => (
            <div key={line} style={{ height: `${fontSize * 1.6}px` }}>
              {line}
            </div>
          ))}
        </div>

        {/* Overlayed Highlight + Textarea */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-3 font-mono text-foreground"
            style={{ fontSize: `${fontSize}px`, lineHeight: "1.6" }}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
          {!code && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 p-3 font-mono text-muted-foreground/60"
              style={{ fontSize: `${fontSize}px`, lineHeight: "1.6" }}
            >
              Paste or write your {language} code here...
            </div>
          )}
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={`Code editor, ${language}`}
            placeholder=""
            className="relative z-10 h-full w-full cursor-text resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-transparent caret-foreground focus:outline-none selection:bg-primary/25"
            style={{ fontSize: `${fontSize}px`, lineHeight: "1.6" }}
          />
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-3 py-3 sm:px-4">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{lines.length} lines</span>
          <span
            className={
              code.length > 10_000 ? "font-medium text-destructive" : ""
            }
          >
            {code.length.toLocaleString()} / 10,000 chars
          </span>
        </div>

        <Button
          type="button"
          onClick={onAnalyze}
          disabled={isLoading || !canAnalyze || code.length > 10_000}
          className="w-full gap-2 sm:w-auto"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {loadingLabel}
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              {actionLabel}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
