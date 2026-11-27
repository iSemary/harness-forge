"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

const DASHBOARD_THEME_INIT_KEY = "hf_dashboard_theme_initialized";

export function DashboardThemeDefault() {
  const { setTheme } = useTheme();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("theme");
      const initialized = window.sessionStorage.getItem(DASHBOARD_THEME_INIT_KEY);
      if (!initialized && (!stored || stored === "dark")) {
        setTheme("light");
      }
      window.sessionStorage.setItem(DASHBOARD_THEME_INIT_KEY, "1");
    } catch {
      setTheme("light");
    }
  }, [setTheme]);

  return null;
}
