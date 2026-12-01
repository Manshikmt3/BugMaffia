"use client";

import { AlertCircle, ArrowRight, Code2, ShieldCheck, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CodeEditor } from "./code-editor";
import { ReviewResults } from "./review-results";

export function CodeReviewView({
  code,
  language,
  review,
  reviewError,
  isLoading,
  fontSize,
  onCodeChange,
  onLanguageChange,
  onAnalyze,
}) {
  return (
    <div className="mx-auto max-w-375 space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              BugMaffia Code Review
            </Badge>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Your API key stays server-side
            </span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Code review workspace</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Inspect your code for bugs, performance improvements, and readability — then compare it with a refactored version.
          </p>
        </div>
        <div className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
          <Code2 className="h-4 w-4" />
          <span>Paste code or upload a source file</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </div>

      {reviewError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{reviewError}</AlertDescription>
        </Alert>
      )}

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(380px,0.92fr)]">
        <section aria-label="Code editor" className="min-w-0">
          <CodeEditor
            code={code}
            language={language}
            onCodeChange={onCodeChange}
            onLanguageChange={onLanguageChange}
            onAnalyze={onAnalyze}
            isLoading={isLoading}
            fontSize={fontSize}
          />
        </section>
        <section aria-label="AI review results" className="min-w-0">
          <ReviewResults review={review} isLoading={isLoading} />
        </section>
      </div>

      {review && (
        <Card className="border-primary/15 bg-primary/[0.035]">
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Review complete. Update the source and analyze again to refresh these findings.
            </p>
            <span className="shrink-0 text-xs text-muted-foreground">
              {review.createdAt ? new Date(review.createdAt).toLocaleString() : "Just now"}
            </span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
