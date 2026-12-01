"use client";

import { useState } from "react";
import {
  BookOpen,
  Code2,
  HelpCircle,
  History,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { BugMaffiaMark } from "./brand-mark";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "review", label: "New Code Review", icon: Code2 },
  { id: "explain", label: "Explain Code", icon: BookOpen },
  { id: "libraries", label: "Library Analysis", icon: Package },
  { id: "history", label: "Review History", icon: History },
  { id: "documentation", label: "Documentation", icon: BookOpen },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "support", label: "Help & Support", icon: HelpCircle },
];

function SidebarContent({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  isMobile = false,
}) {
  return (
    <div className="flex h-full flex-col bg-[hsl(var(--sidebar))] text-[hsl(var(--sidebar-foreground))]">
      {/* Brand */}
      <div
        className={cn(
          "flex h-16 items-center border-b px-4",
          collapsed && !isMobile ? "justify-center px-2" : "justify-between"
        )}
      >
        <button
          type="button"
          onClick={() => onSelectTab("dashboard")}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <BugMaffiaMark className="h-10 w-10 shrink-0 drop-shadow-[0_4px_12px_rgba(124,58,237,0.35)]" />
          {(!collapsed || isMobile) && (
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight">
                BugMaffia
              </span>
              <span className="block text-[11px] text-muted-foreground">
                The Code Has a New Boss.
              </span>
            </div>
          )}
        </button>

        {!isMobile && !collapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                "group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                collapsed && !isMobile && "justify-center px-2",
                isActive
                  ? "bg-primary/12 text-primary shadow-sm ring-1 ring-primary/20 dark:bg-primary/15"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Expand button when collapsed */}
      {!isMobile && collapsed && (
        <div className="border-t p-3 flex justify-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Footer status pill */}
      {(!collapsed || isMobile) && (
        <div className="border-t p-3">
          <div className="rounded-lg border bg-card/60 px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span>BugMaffia Engine</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Server-side API integration
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ activeTab, onSelectTab, children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label || "BugMaffia";

  const handleNavSelect = (id) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:block shrink-0 border-r transition-all duration-200 ease-in-out",
          collapsed ? "w-18" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent
            activeTab={activeTab}
            onSelectTab={handleNavSelect}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
          />
        </div>
      </aside>

      {/* Mobile Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <SheetDescription className="sr-only">
            Navigate between the BugMaffia workspace sections.
          </SheetDescription>
          <SidebarContent
            activeTab={activeTab}
            onSelectTab={handleNavSelect}
            collapsed={false}
            isMobile
          />
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-base font-semibold tracking-tight sm:text-lg">
                {activeTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab !== "review" && (
              <Button
                size="sm"
                onClick={() => handleNavSelect("review")}
                className="hidden sm:inline-flex gap-1.5 bg-linear-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5" />
                New Review
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
