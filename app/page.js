"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/bugmaffia/app-shell";
import { CodeReviewView } from "@/components/bugmaffia/code-review-view";
import { DashboardView } from "@/components/bugmaffia/dashboard-view";
import { HistoryView } from "@/components/bugmaffia/history-view";
import { HelpView, SettingsView } from "@/components/bugmaffia/utility-views";

export default function Home() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [review, setReview] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(() => {
    if (typeof window === "undefined") return 14;
    const savedSize = Number(
      window.localStorage.getItem("bugmaffia-editor-font-size")
    );
    return Number.isFinite(savedSize) && savedSize >= 12 && savedSize <= 20
      ? savedSize
      : 14;
  });
  const [sessionReviews, setSessionReviews] = useState([]);

  const changeEditorFontSize = (value) => {
    const nextSize = Number(value);
    setEditorFontSize(nextSize);
    window.localStorage.setItem("bugmaffia-editor-font-size", String(nextSize));
  };

  const startReview = () => {
    setReview(null);
    setReviewError("");
    setActiveTab("review");
  };

  const selectSessionReview = (item) => {
    setCode(item.code || "");
    setLanguage(item.language || "javascript");
    setReview(item);
    setReviewError("");
    setActiveTab("review");
  };

  const clearSessionHistory = () => {
    setSessionReviews([]);
    toast.success("Session review history cleared");
  };

  const updateCode = (nextCode) => {
    setCode(nextCode);
    if (review && nextCode !== review.code) setReview(null);
    setReviewError("");
  };

  const updateLanguage = (nextLanguage) => {
    setLanguage(nextLanguage);
    if (review && nextLanguage !== review.language) setReview(null);
  };

  const analyzeCode = async () => {
    if (!code.trim() || isReviewing) return;
    setIsReviewing(true);
    setReview(null);
    setReviewError("");
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "The code review could not be completed.");
      }
      setReview(data.review);
      const sessionReview = {
        ...data.review,
        id:
          globalThis.crypto?.randomUUID?.() ||
          `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
      setSessionReviews((current) =>
        [sessionReview, ...current].slice(0, 50)
      );
      toast.success("Code analysis complete");
    } catch (error) {
      setReviewError(error.message || "The code review could not be completed.");
      toast.error(error.message || "The code review could not be completed.");
    } finally {
      setIsReviewing(false);
    }
  };

  let page;
  if (activeTab === "dashboard") {
    page = (
      <DashboardView
        reviews={sessionReviews}
        onStartReview={startReview}
        onOpenHistory={() => setActiveTab("history")}
        onSelectReview={selectSessionReview}
      />
    );
  } else if (activeTab === "review") {
    page = (
      <CodeReviewView
        code={code}
        language={language}
        review={review}
        reviewError={reviewError}
        isLoading={isReviewing}
        fontSize={editorFontSize}
        onCodeChange={updateCode}
        onLanguageChange={updateLanguage}
        onAnalyze={analyzeCode}
      />
    );
  } else if (activeTab === "history") {
    page = (
      <HistoryView
        reviews={sessionReviews}
        onSelectReview={selectSessionReview}
        onClearHistory={clearSessionHistory}
        onStartReview={startReview}
      />
    );
  } else if (activeTab === "settings") {
    page = (
      <SettingsView
        editorFontSize={editorFontSize}
        onEditorFontSizeChange={changeEditorFontSize}
      />
    );
  } else {
    page = (
      <HelpView
        mode={activeTab === "support" ? "support" : "documentation"}
        onStartReview={startReview}
      />
    );
  }

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {page}
    </AppShell>
  );
}
