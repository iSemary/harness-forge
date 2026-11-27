"use client";

import React, { useState, useEffect } from "react";
import {
  PanelLeft,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  User,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  tenantSlug?: string;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
}

export function Navbar({
  tenantSlug = "demo",
  onToggleCollapse,
  onOpenMobile,
}: NavbarProps) {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setIsDarkMode(isDark);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <header className="h-14 bg-card border-b border-border px-4 lg:px-6 flex items-center justify-between select-none shrink-0">
      {/* Left section: Collapse Trigger & Workspace Switcher */}
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobile}
          className="lg:hidden text-muted-foreground hover:text-foreground"
          aria-label="Open navigation"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        {/* Desktop Collapse Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex text-muted-foreground hover:text-foreground"
          aria-label="Toggle sidebar"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        {/* Workspace Switcher Pill */}
        <div className="flex items-center gap-2 pl-1 border-l border-border/60">
          <button
            type="button"
            className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-border bg-zinc-50/50 dark:bg-zinc-900/50 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/70 transition-colors shadow-2xs"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-xs font-semibold text-foreground tracking-tight capitalize">
              {tenantSlug} Workspace
            </span>
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Right section: Utility Icons & User Avatar */}
      <div className="flex items-center gap-2">
        {/* Tenant Scoped Indicator */}
        <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-muted-foreground bg-zinc-50 dark:bg-zinc-900 border border-border">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Tenant Scoped</span>
        </div>

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground relative"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </Button>

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Toggle theme"
        >
          {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        {/* User Avatar */}
        <div className="h-7 w-7 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center font-medium text-xs shadow-2xs cursor-pointer ml-1">
          <User className="h-3.5 w-3.5" />
        </div>
      </div>
    </header>
  );
}
