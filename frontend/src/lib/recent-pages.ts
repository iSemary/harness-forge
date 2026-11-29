export interface RecentPage {
  href: string;
  label: string;
  translationKey?: string;
  visitedAt: number;
}

const STORAGE_KEY = "hf_recent_pages_v1";
const MAX_RECENT = 5;

export function readRecentPages(): RecentPage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as RecentPage[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentPage(href: string, label: string, translationKey?: string): RecentPage[] {
  if (typeof window === "undefined") return [];
  const current = readRecentPages().filter((item) => item.href !== href);
  const next: RecentPage[] = [
    { href, label, translationKey, visitedAt: Date.now() },
    ...current,
  ].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
