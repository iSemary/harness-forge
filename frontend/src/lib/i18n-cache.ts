/**
 * Client-side translation cache manager backed by browser localStorage.
 *
 * Implements deterministic version reconciliation:
 * - When bootstrap reports a catalog version, cached dictionaries persist across reloads.
 * - When version matches, translation payloads are served from client cache without network overhead.
 * - If the version changes (deploy or landlord edit), stale caches are automatically evicted.
 */

const STORAGE_KEY_VERSION = "hf_i18n_v";
const STORAGE_KEY_PREFIX_DICT = "hf_i18n_dict_";
const STORAGE_KEY_LOCALE = "hf_locale";

const memoryCache = new Map<string, string>();

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeGet(key: string): string | null {
  if (!isBrowser()) return memoryCache.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryCache.get(key) ?? null;
  }
}

function safeSet(key: string, value: string): void {
  if (!isBrowser()) {
    memoryCache.set(key, value);
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryCache.set(key, value);
  }
}

function safeRemove(key: string): void {
  if (!isBrowser()) {
    memoryCache.delete(key);
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    memoryCache.delete(key);
  }
}

export function getStoredTranslationVersion(): string | null {
  return safeGet(STORAGE_KEY_VERSION);
}

export function getStoredLocale(): string | null {
  const local = safeGet(STORAGE_KEY_LOCALE);
  if (local) return local;
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)hf_locale=([^;]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

export function setStoredLocale(locale: string): void {
  safeSet(STORAGE_KEY_LOCALE, locale);
  if (typeof document !== "undefined") {
    document.cookie = `hf_locale=${encodeURIComponent(locale)}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export function getCachedTranslations(locale: string): Record<string, string> | null {
  const raw = safeGet(`${STORAGE_KEY_PREFIX_DICT}${locale}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return null;
  }
}

export function saveCachedTranslations(
  locale: string,
  translations: Record<string, string>,
  version: string
): void {
  safeSet(STORAGE_KEY_VERSION, version);
  safeSet(`${STORAGE_KEY_PREFIX_DICT}${locale}`, JSON.stringify(translations));
}

export function clearTranslationCache(newVersion?: string | null): void {
  if (isBrowser()) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(STORAGE_KEY_PREFIX_DICT) || k === STORAGE_KEY_VERSION)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore localStorage read errors
    }
  }
  memoryCache.clear();
  if (newVersion) {
    safeSet(STORAGE_KEY_VERSION, newVersion);
  }
}
