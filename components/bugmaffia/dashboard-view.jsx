"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Bug,
  Code2,
  History,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getLanguageLabel, getQualitySeverity } from "./constants";
import { BugMaffiaMark } from "./brand-mark";

export function DashboardView({
  reviews,
  onStartReview,
  onOpenHistory,
  onSelectReview,
}) {
  const totalReviews = reviews.length;
  const totalBugs = reviews.reduce(
    (sum, item) =>
      sum + (Array.isArray(item.bugs) ? item.bugs.length : 0),
    0
  );
  const successfulReviews = reviews.filter(
    (item) =>
      typeof item.qualityScore === "number" && item.qualityScore >= 8
  ).length;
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

  const stats = [
    {
      label: "Total Reviews",
      value: totalReviews,
      detail: "Current browser session",
      icon: Code2,
      iconClass: "bg-indigo-500/10 text-indigo-400",
    },
    {
      label: "Successful Reviews",
      value: successfulReviews,
      detail: "Quality score of 8 or higher",
      icon: Zap,
      iconClass: "bg-emerald-500/10 text-emerald-400",
    },
    {
      label: "Critical Issues",
      value: totalBugs,
      detail: "Bug findings across reviews",
      icon: Bug,
      iconClass: "bg-red-500/10 text-red-400",
    },
    {
      label: "Average Code Quality",
      value: averageScore ? `${averageScore}/10` : "—",
      detail: averageScore ? "Completed reviews" : "Start a review",
      icon: Target,
      iconClass: "bg-cyan-500/10 text-cyan-400",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative overflow-hidden rounded-xl border border-primary/20 bg-linear-to-br from-violet-500/14 via-card to-emerald-500/8"
      >
        <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-cyan-400/5 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              BugMaffia code intelligence
            </div>
            <div className="flex items-center gap-3">
              <BugMaffiaMark className="h-14 w-14 shrink-0" title="BugMaffia mascot" />
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Welcome to BugMaffia
                </h2>
                <p className="mt-1 text-sm font-medium text-emerald-400">
                  The Code Has a New Boss.
                </p>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground sm:text-base">
              Your code. Our territory. Zero tolerance for bugs.
            </p>
          </div>
          <Button
            size="lg"
            onClick={onStartReview}
            className="w-full gap-2 bg-linear-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/15 sm:w-auto"
          >
            <Code2 className="h-4 w-4" />
            Start code review
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </motion.section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Session review statistics">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="transition-colors hover:border-primary/30">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.iconClass}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tracking-tight">{stat.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{stat.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent session reviews</CardTitle>
            <Button variant="ghost" size="sm" onClick={onOpenHistory} className="gap-1.5">
              <History className="h-4 w-4" />
              View history
            </Button>
          </CardHeader>
          <CardContent>
            {recentReviews.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <Code2 className="mx-auto h-8 w-8 text-muted-foreground/60" />
                <p className="mt-3 text-sm font-medium">No reviews yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Completed reviews will stay here until this tab is refreshed.
                </p>
              </div>
            ) : (
              <div className="divide-y rounded-lg border">
                {recentReviews.map((item) => {
                  const severity = getQualitySeverity(item.qualityScore ?? 5);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectReview(item)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors first:rounded-t-lg last:rounded-b-lg hover:bg-muted/40"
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="h-4 w-4 text-primary" />
              Quick actions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button onClick={onStartReview} className="justify-start gap-2">
              <Code2 className="h-4 w-4" />
              New code review
            </Button>
            <Button variant="outline" onClick={onOpenHistory} className="justify-start gap-2">
              <History className="h-4 w-4" />
              Open session history
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
