"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Gauge,
  LockKeyhole,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getQualitySeverity } from "./constants";
import { BugMaffiaMark } from "./brand-mark";

function FindingList({ items, icon: Icon, tone, emptyMessage }) {
  if (!items?.length) {
    return (
      <div className="rounded-lg border border-dashed p-5 text-center">
        <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
        <p className="mt-2 text-sm font-medium">{emptyMessage}</p>
        <p className="mt-1 text-xs text-muted-foreground">No findings were returned for this category.</p>
      </div>
    );
  }

  const tones = {
    critical: "border-red-500/20 bg-red-500/[0.06] text-red-700 dark:text-red-300",
    warning: "border-orange-500/20 bg-orange-500/[0.06] text-orange-800 dark:text-orange-200",
    suggestion: "border-blue-500/20 bg-blue-500/[0.06] text-blue-800 dark:text-blue-200",
  };

  return (
    <ul className="space-y-2.5">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className={`flex gap-3 rounded-lg border p-3.5 text-sm leading-relaxed ${tones[tone]}`}>
          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function CopyButton({ value, label = "Copy" }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value || "");
      setCopied(true);
      toast.success("Copied to clipboard");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} disabled={!value} className="h-8 gap-1.5 text-xs">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Clipboard className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

function LoadingResults() {
  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex items-center gap-3">
          <BugMaffiaMark className="h-12 w-12 animate-pulse" title="BugMaffia is reviewing" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-52 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <p className="text-center text-xs text-muted-foreground">
          BugMaffia is hunting bugs in your code. Longer requests may take a little while.
        </p>
      </CardContent>
    </Card>
  );
}

export function ReviewResults({ review, isLoading }) {
  if (isLoading) return <LoadingResults />;

  if (!review) {
    return (
      <Card className="flex min-h-110 items-center justify-center border-dashed bg-card/60">
        <CardContent className="max-w-sm p-8 text-center">
          <BugMaffiaMark className="mx-auto h-16 w-16" title="BugMaffia review mascot" />
          <h3 className="mt-4 text-base font-semibold">Your review will appear here</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Add a snippet in the editor and select <span className="font-medium text-foreground">Analyze Code</span> to get a structured review.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2 text-left text-xs text-muted-foreground">
            <span className="flex items-center gap-2 rounded-md border p-2"><Bug className="h-3.5 w-3.5 text-red-500" />Bug findings</span>
            <span className="flex items-center gap-2 rounded-md border p-2"><Zap className="h-3.5 w-3.5 text-orange-500" />Optimizations</span>
            <span className="flex items-center gap-2 rounded-md border p-2"><BookOpen className="h-3.5 w-3.5 text-blue-500" />Readability</span>
            <span className="flex items-center gap-2 rounded-md border p-2"><Code2 className="h-3.5 w-3.5 text-primary" />Refactoring</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const score = typeof review.qualityScore === "number" ? review.qualityScore : null;
  const scorePercent = score === null ? 0 : Math.min(100, Math.max(0, score * 10));
  const severity = score === null ? null : getQualitySeverity(score);
  const bugs = Array.isArray(review.bugs) ? review.bugs : [];
  const optimizations = Array.isArray(review.optimizations) ? review.optimizations : [];
  const readability = Array.isArray(review.readability) ? review.readability : [];
  const refactored = typeof review.refactored === "string" ? review.refactored : "";

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Gauge className="h-4 w-4 text-primary" />
                Code quality
              </div>
              <p className="mt-2 text-3xl font-semibold tracking-tight">
                {score === null ? "—" : <>{score}<span className="ml-1 text-base font-normal text-muted-foreground">/10</span></>}
              </p>
              {severity && (
                <Badge variant="outline" className={`mt-2 ${severity.badgeClass}`}>
                  {severity.label}
                </Badge>
              )}
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <Progress value={scorePercent} className="mt-4 h-2" />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Code2 className="h-4 w-4 text-primary" />
            Review summary
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {review.summary || "The review is complete. See the findings below."}
          </p>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardContent className="min-w-0 p-4 sm:p-5">
          <Tabs defaultValue="bugs">
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1 sm:grid-cols-6">
              <TabsTrigger value="bugs" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><Bug className="h-3.5 w-3.5" /><span className="truncate">Bugs</span></TabsTrigger>
              <TabsTrigger value="optimize" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><Zap className="h-3.5 w-3.5" /><span className="truncate">Optimize</span></TabsTrigger>
              <TabsTrigger value="readability" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><BookOpen className="h-3.5 w-3.5" /><span className="truncate">Readability</span></TabsTrigger>
              <TabsTrigger value="security" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><LockKeyhole className="h-3.5 w-3.5" /><span className="truncate">Security</span></TabsTrigger>
              <TabsTrigger value="refactored" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><Code2 className="h-3.5 w-3.5" /><span className="truncate">Refactor</span></TabsTrigger>
              <TabsTrigger value="explanation" className="min-w-0 px-1.5 text-[11px] sm:text-xs"><BookOpen className="h-3.5 w-3.5" /><span className="truncate">Explain</span></TabsTrigger>
            </TabsList>

            <TabsContent value="bugs" className="mt-4 space-y-3">
              <h4 className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="h-4 w-4 text-red-500" />Bug detection <span className="text-xs font-normal text-muted-foreground">({bugs.length})</span></h4>
              <FindingList items={bugs} icon={Bug} tone="critical" emptyMessage="No bugs reported" />
            </TabsContent>
            <TabsContent value="optimize" className="mt-4 space-y-3">
              <h4 className="flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-orange-500" />Code optimization <span className="text-xs font-normal text-muted-foreground">({optimizations.length})</span></h4>
              <FindingList items={optimizations} icon={Zap} tone="warning" emptyMessage="No optimization suggestions" />
            </TabsContent>
            <TabsContent value="readability" className="mt-4 space-y-3">
              <h4 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4 text-blue-500" />Readability analysis <span className="text-xs font-normal text-muted-foreground">({readability.length})</span></h4>
              <FindingList items={readability} icon={BookOpen} tone="suggestion" emptyMessage="No readability suggestions" />
            </TabsContent>
            <TabsContent value="security" className="mt-4">
              <div className="rounded-lg border border-dashed p-5">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Security findings aren’t included in this review</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      The current review API does not return a dedicated security analysis. No security status is inferred from the other findings.
                    </p>
                  </div>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="refactored" className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h4 className="flex items-center gap-2 text-sm font-semibold"><Code2 className="h-4 w-4 text-primary" />Refactored code</h4>
                <CopyButton value={refactored} label="Copy code" />
              </div>
              {refactored ? (
                <pre className="max-h-130 overflow-auto rounded-lg border bg-[hsl(var(--editor-bg))] p-4 text-xs leading-relaxed text-foreground sm:text-sm"><code>{refactored}</code></pre>
              ) : (
                <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">No refactored code was returned.</p>
              )}
            </TabsContent>
            <TabsContent value="explanation" className="mt-4">
              <div className="rounded-lg border bg-muted/20 p-4">
                <h4 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4 text-primary" />Detailed explanation</h4>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {review.explanation || "No explanation was returned."}
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
