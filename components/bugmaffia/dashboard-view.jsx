"use client";

import {
  ArrowRight,
  BookOpen,
  Bug,
  Code2,
  History,
  Package,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getLanguageLabel, getQualitySeverity } from "./constants";

export function DashboardView({
  reviews,
  onStartReview,
  onOpenHistory,
  onSelectReview,
  onOpenExplain,
  onOpenLibraries,
}) {
  const totalReviews = reviews.length;
  const totalBugs = reviews.reduce(
    (sum, item) => sum + (Array.isArray(item.bugs) ? item.bugs.length : 0),
    0
  );
  const averageScore =
    totalReviews > 0
      ? (
          reviews.reduce(
            (sum, item) =>
              sum +
              (typeof item.qualityScore === "number" ? item.qualityScore : 0),
            0
          ) / totalReviews
        ).toFixed(1)
      : null;
  const recentReviews = reviews.slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="flex flex-col justify-between gap-5 border-b pb-6 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-primary">
            BugMaffia · The Code Has a New Boss.
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">Your workspace</h2>
          <p className="text-sm text-muted-foreground">
            A clear view of the reviews you’ve run in this tab.
          </p>
        </div>
        <Button onClick={onStartReview} className="w-full gap-2 sm:w-auto">
          <Code2 className="h-4 w-4" />
          Start a review
          <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      <section
        className="grid grid-cols-1 divide-y rounded-lg border sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        aria-label="Current session review statistics"
      >
        <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <Code2 className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Reviews this session</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">
              {totalReviews}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <Bug className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Bug findings</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">
              {totalBugs}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <span className="font-mono text-sm text-muted-foreground">/10</span>
          <div>
            <p className="text-xs text-muted-foreground">
              Average quality score
            </p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">
              {averageScore ?? "—"}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Recent reviews</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Only visible in this browser tab.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onOpenHistory}
              className="gap-1.5"
            >
              <History className="h-4 w-4" />
              View history
            </Button>
          </div>
          {recentReviews.length === 0 ? (
            <div className="rounded-lg border border-dashed px-5 py-10 text-center">
              <Code2 className="mx-auto h-5 w-5 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Nothing reviewed yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Run your first review to see findings and quality scores here.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={onStartReview}
                className="mt-4"
              >
                Review code
              </Button>
            </div>
          ) : (
            <div className="divide-y border-y">
              {recentReviews.map((item) => {
                const severity = getQualitySeverity(item.qualityScore ?? 5);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectReview(item)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.summary || "Code review"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {getLanguageLabel(item.language)} ·{" "}
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Just now"}
                      </p>
                    </div>
                    <Badge variant="outline" className={severity.badgeClass}>
                      {item.qualityScore ?? "—"}/10
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <h3 className="text-sm font-semibold">Tools</h3>
          <div className="grid gap-2">
            <Button
              onClick={onStartReview}
              variant="outline"
              className="justify-start gap-2"
            >
              <Code2 className="h-4 w-4" />
              Review code
            </Button>
            <Button
              variant="outline"
              onClick={onOpenExplain}
              className="justify-start gap-2"
            >
              <BookOpen className="h-4 w-4" />
              Explain a snippet
            </Button>
            <Button
              variant="outline"
              onClick={onOpenLibraries}
              className="justify-start gap-2"
            >
              <Package className="h-4 w-4" />
              Inspect dependencies
            </Button>
          </div>
        </aside>
      </section>
    </div>
  );
}
