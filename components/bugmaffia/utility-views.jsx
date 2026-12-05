"use client";

import { BookOpen, ExternalLink, FileCode2, Keyboard, LifeBuoy, Minus, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export function SettingsView({ editorFontSize, onEditorFontSizeChange }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Tune the editor to fit your workflow.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><FileCode2 className="h-4 w-4 text-primary" />Code editor</CardTitle>
          <CardDescription>Preferences stay in this tab and reset when it is refreshed or closed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label htmlFor="editor-font-size" className="text-sm font-medium">Editor font size</Label>
              <p className="mt-1 text-xs text-muted-foreground">Adjust code text from 12 to 20 pixels.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" aria-label="Decrease editor font size" disabled={editorFontSize <= 12} onClick={() => onEditorFontSizeChange(editorFontSize - 1)}><Minus className="h-4 w-4" /></Button>
              <span id="editor-font-size" className="w-16 text-center font-mono text-sm">{editorFontSize}px</span>
              <Button type="button" variant="outline" size="icon" aria-label="Increase editor font size" disabled={editorFontSize >= 20} onClick={() => onEditorFontSizeChange(editorFontSize + 1)}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>
          <Separator />
          <div className="flex items-start gap-3">
            <Keyboard className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Editor shortcut</p>
              <p className="mt-1 text-xs text-muted-foreground">Press Ctrl/Cmd + Enter to analyze the current code.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function HelpView({ mode = "documentation", onStartReview }) {
  const isSupport = mode === "support";
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {isSupport ? "Help & support" : "Documentation"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSupport
            ? "Troubleshooting and common questions for BugMaffia."
            : "A quick guide to getting reliable feedback from BugMaffia."}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4 text-primary" />Run a code review</CardTitle>
            <CardDescription>Submit a snippet for BugMaffia code review.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3"><span className="font-mono text-primary">01</span>Choose a language or upload a source file.</li>
              <li className="flex gap-3"><span className="font-mono text-primary">02</span>Paste your code or start from an included sample.</li>
              <li className="flex gap-3"><span className="font-mono text-primary">03</span>Analyze and review findings, refactoring, and explanation.</li>
            </ol>
            <Button onClick={onStartReview} className="w-full">Open code review</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-4 w-4 text-primary" />Review categories</CardTitle>
            <CardDescription>Understand what the current AI response includes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p><span className="font-medium text-foreground">Bugs:</span> potential errors or incorrect behavior.</p>
            <p><span className="font-medium text-foreground">Optimize:</span> performance and implementation opportunities.</p>
            <p><span className="font-medium text-foreground">Readability:</span> clarity and maintainability suggestions.</p>
            <p><span className="font-medium text-foreground">Refactor & explain:</span> suggested code and a mentor-style walkthrough.</p>
            <p className="rounded-md border border-orange-500/20 bg-orange-500/5 p-3 text-xs">Security findings are not part of the current review API response.</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <LifeBuoy className="mt-0.5 h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-medium">Need more details?</p>
              <p className="mt-1 text-xs text-muted-foreground">See setup, API endpoints, and environment configuration in the project README.</p>
            </div>
          </div>
          <a href="https://github.com/Manshikmt3/BugMaffia" target="_blank" rel="noreferrer" className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            Project repository <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
