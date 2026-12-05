"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/bugmaffia/app-shell";
import { CodeReviewView } from "@/components/bugmaffia/code-review-view";
import { DashboardView } from "@/components/bugmaffia/dashboard-view";
import { HistoryView } from "@/components/bugmaffia/history-view";
import {
  ExplainCodeView,
  LibraryAnalysisView,
} from "@/components/bugmaffia/learning-views";
import { HelpView, SettingsView } from "@/components/bugmaffia/utility-views";

export default function Home() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [review, setReview] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [explanationError, setExplanationError] = useState("");
  const [isExplaining, setIsExplaining] = useState(false);
  const [libraryAnalysis, setLibraryAnalysis] = useState(null);
  const [libraryError, setLibraryError] = useState("");
  const [isAnalyzingLibraries, setIsAnalyzingLibraries] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(14);
  const [sessionReviews, setSessionReviews] = useState([]);

  const changeEditorFontSize = (value) => {
    setEditorFontSize(Number(value));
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
    setExplanation(null);
    setLibraryAnalysis(null);
    setReviewError("");
    setExplanationError("");
    setLibraryError("");
  };

  const updateLanguage = (nextLanguage) => {
    setLanguage(nextLanguage);
    if (review && nextLanguage !== review.language) setReview(null);
    setExplanation(null);
    setLibraryAnalysis(null);
    setExplanationError("");
    setLibraryError("");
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
      setSessionReviews((current) => [sessionReview, ...current]);
      toast.success("Code analysis complete");
    } catch (error) {
      setReviewError(error.message || "The code review could not be completed.");
      toast.error(error.message || "The code review could not be completed.");
    } finally {
      setIsReviewing(false);
    }
  };

  const explainCurrentCode = async () => {
    if (!code.trim() || isExplaining) return;
    setIsExplaining(true);
    setExplanation(null);
    setExplanationError("");
    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "The code explanation could not be completed.");
      }
      setExplanation(data.explanation);
      toast.success("Code explanation complete");
    } catch (error) {
      setExplanationError(error.message || "The code explanation could not be completed.");
      toast.error(error.message || "The code explanation could not be completed.");
    } finally {
      setIsExplaining(false);
    }
  };

  const analyzeCurrentLibraries = async (manifestFiles = []) => {
    if ((!code.trim() && !manifestFiles.length) || isAnalyzingLibraries) return;
    setIsAnalyzingLibraries(true);
    setLibraryAnalysis(null);
    setLibraryError("");
    try {
      const response = await fetch("/api/libraries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language, manifestFiles }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Library analysis could not be completed.");
      }
      setLibraryAnalysis(data.analysis);
      toast.success("Library analysis complete");
    } catch (error) {
      setLibraryError(error.message || "Library analysis could not be completed.");
      toast.error(error.message || "Library analysis could not be completed.");
    } finally {
      setIsAnalyzingLibraries(false);
    }
  };

  const clearLibraryResults = () => {
    setLibraryAnalysis(null);
    setLibraryError("");
  };

  let page;
  if (activeTab === "dashboard") {
    page = (
      <DashboardView
        reviews={sessionReviews}
        onStartReview={startReview}
        onOpenHistory={() => setActiveTab("history")}
        onSelectReview={selectSessionReview}
        onOpenExplain={() => setActiveTab("explain")}
        onOpenLibraries={() => setActiveTab("libraries")}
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
  } else if (activeTab === "explain") {
    page = (
      <ExplainCodeView
        code={code}
        language={language}
        explanation={explanation}
        error={explanationError}
        isLoading={isExplaining}
        fontSize={editorFontSize}
        onCodeChange={updateCode}
        onLanguageChange={updateLanguage}
        onExplain={explainCurrentCode}
      />
    );
  } else if (activeTab === "libraries") {
    page = (
      <LibraryAnalysisView
        code={code}
        language={language}
        analysis={libraryAnalysis}
        error={libraryError}
        isLoading={isAnalyzingLibraries}
        fontSize={editorFontSize}
        onCodeChange={updateCode}
        onLanguageChange={updateLanguage}
        onAnalyze={analyzeCurrentLibraries}
        onInputsChange={clearLibraryResults}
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
