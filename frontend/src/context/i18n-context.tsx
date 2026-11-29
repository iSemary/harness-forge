"use client";

import * as React from "react";
import api from "@/lib/api";
import {
  clearTranslationCache,
  getCachedTranslations,
  getStoredLocale,
  getStoredTranslationVersion,
  saveCachedTranslations,
  setStoredLocale,
} from "@/lib/i18n-cache";

export interface LanguageItem {
  id: string;
  code: string;
  name: string;
  native_name: string;
  is_rtl: boolean;
  is_default: boolean;
  is_active: boolean;
}

export interface I18nContextValue {
  locale: string;
  dir: "ltr" | "rtl";
  isRTL: boolean;
  languages: LanguageItem[];
  t: (key: string, fallback?: string) => string;
  setLocale: (locale: string) => Promise<void>;
  loading: boolean;
  version: string;
  refreshTranslations: () => Promise<void>;
}

const I18nContext = React.createContext<I18nContextValue | undefined>(undefined);

const FALLBACK_LANGUAGES: LanguageItem[] = [
  {
    id: "en",
    code: "en",
    name: "English",
    native_name: "English",
    is_rtl: false,
    is_default: true,
    is_active: true,
  },
  {
    id: "ar",
    code: "ar",
    name: "Arabic",
    native_name: "العربية",
    is_rtl: true,
    is_default: false,
    is_active: true,
  },
  {
    id: "fr",
    code: "fr",
    name: "French",
    native_name: "Français",
    is_rtl: false,
    is_default: false,
    is_active: true,
  },
];

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<string>(() => {
    if (typeof window !== "undefined") {
      return getStoredLocale() || "en";
    }
    return "en";
  });

  const [languages, setLanguages] = React.useState<LanguageItem[]>(FALLBACK_LANGUAGES);
  const [translations, setTranslations] = React.useState<Record<string, string>>({});
  const [version, setVersion] = React.useState<string>("");
  const [loading, setLoading] = React.useState<boolean>(true);

  const activeLanguage = React.useMemo(() => {
    return languages.find((l) => l.code === locale) || languages.find((l) => l.is_default) || FALLBACK_LANGUAGES[0];
  }, [languages, locale]);

  const dir: "ltr" | "rtl" = activeLanguage.is_rtl ? "rtl" : "ltr";
  const isRTL = activeLanguage.is_rtl;

  // Apply HTML attributes
  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
      if (isRTL) {
        document.documentElement.classList.add("rtl");
      } else {
        document.documentElement.classList.remove("rtl");
      }
    }
  }, [locale, dir, isRTL]);

  const loadBundle = React.useCallback(async (targetLocale: string, forceRefetch = false) => {
    try {
      const storedVersion = getStoredTranslationVersion();
      const cached = !forceRefetch ? getCachedTranslations(targetLocale) : null;

      // Request bootstrap from utilities backend
      const res = await api.get(`/localization/bootstrap?lang=${targetLocale}`);
      const data = res.data?.data || res.data;

      if (!data) return;

      const serverVersion = data.version || "";
      const langs = (data.languages && data.languages.length > 0) ? data.languages : FALLBACK_LANGUAGES;
      setLanguages(langs);
      setVersion(serverVersion);

      if (!forceRefetch && cached && storedVersion === serverVersion) {
        setTranslations(cached);
        return;
      }

      // If version mismatch, flush old caches
      if (storedVersion && storedVersion !== serverVersion) {
        clearTranslationCache(serverVersion);
      }

      const freshTranslations = data.translations || {};
      setTranslations(freshTranslations);
      saveCachedTranslations(targetLocale, freshTranslations, serverVersion);
    } catch {
      // Fallback to cache if available
      const cached = getCachedTranslations(targetLocale);
      if (cached) {
        setTranslations(cached);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadBundle(locale);
  }, [locale, loadBundle]);

  const setLocale = React.useCallback(
    async (newLocale: string) => {
      setStoredLocale(newLocale);
      setLocaleState(newLocale);
      setLoading(true);
      await loadBundle(newLocale);
    },
    [loadBundle]
  );

  const refreshTranslations = React.useCallback(async () => {
    setLoading(true);
    await loadBundle(locale, true);
  }, [locale, loadBundle]);

  const t = React.useCallback(
    (key: string, fallback?: string): string => {
      if (translations[key]) {
        return translations[key];
      }
      if (fallback !== undefined) {
        return fallback;
      }
      // Return humanized last segment of key (e.g. "common.save" -> "Save")
      const parts = key.split(".");
      const last = parts[parts.length - 1];
      return last.charAt(0).toUpperCase() + last.slice(1).replace(/_/g, " ");
    },
    [translations]
  );

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      isRTL,
      languages,
      t,
      setLocale,
      loading,
      version,
      refreshTranslations,
    }),
    [locale, dir, isRTL, languages, t, setLocale, loading, version, refreshTranslations]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = React.useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
