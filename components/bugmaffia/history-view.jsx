"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Code2, History, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getLanguageLabel, getQualitySeverity, SUPPORTED_LANGUAGES } from "./constants";

export function HistoryView({
  reviews,
  onSelectReview,
  onClearHistory,
  onStartReview,
}) {
  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("all");

  const filteredReviews = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return reviews.filter((review) => {
      const matchesLanguage =
        languageFilter === "all" || review.language === languageFilter;
      const matchesQuery =
        !normalizedQuery ||
        [review.summary, review.language, review.code].some(
          (value) =>
            typeof value === "string" &&
            value.toLowerCase().includes(normalizedQuery)
        );
      return matchesLanguage && matchesQuery;
    });
  }, [reviews, query, languageFilter]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <History className="h-4 w-4 text-primary" />
            Temporary workspace data
          </div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Review history
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Reviews remain only in this browser tab until refresh or clearing.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={onClearHistory}
          disabled={reviews.length === 0}
          className="w-fit gap-2"
        >
          <Trash2 className="h-4 w-4" />
          Clear history
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">
            Find a review <span className="font-normal text-muted-foreground">({reviews.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search summary or source code..."
                className="pl-9"
              />
            </div>
            <Select value={languageFilter} onValueChange={setLanguageFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All languages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All languages</SelectItem>
                {SUPPORTED_LANGUAGES.map((language) => (
                  <SelectItem key={language.value} value={language.value}>
                    {language.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {filteredReviews.length === 0 ? (
            <div className="p-10 text-center">
              <Code2 className="mx-auto h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">
                {reviews.length ? "No reviews match your filters" : "No session reviews yet"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {reviews.length
                  ? "Try another search or language."
                  : "Run a code review and it will appear here."}
              </p>
              {!reviews.length && (
                <Button onClick={onStartReview} className="mt-4">
                  Start code review
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {filteredReviews.map((review) => {
                const severity = getQualitySeverity(review.qualityScore ?? 5);
                return (
                  <button
                    key={review.id}
                    type="button"
                    onClick={() => onSelectReview(review)}
                    className="group flex w-full cursor-pointer flex-col gap-3 p-4 text-left transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground">
                        <Code2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-medium leading-relaxed group-hover:text-primary">
                          {review.summary || "Code review"}
                        </p>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {review.createdAt
                            ? new Date(review.createdAt).toLocaleString()
                            : "Just now"}
                          {" · "}
                          {Array.isArray(review.bugs) ? review.bugs.length : 0} bug findings
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {getLanguageLabel(review.language)}
                      </Badge>
                      <Badge variant="outline" className={severity.badgeClass}>
                        {review.qualityScore ?? "—"}/10
                      </Badge>
                      <ArrowUpRight className="ml-1 h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
