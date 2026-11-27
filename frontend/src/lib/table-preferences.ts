export type TableDensity = "comfortable" | "compact";

export interface TablePreferences {
  density?: TableDensity;
  columnVisibility?: Record<string, boolean>;
  pageSize?: number;
}

export interface SavedTableView {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  search?: string;
  pageSize?: number;
}

export function readTablePreferences(key?: string): TablePreferences {
  if (!key || typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`hf_table_prefs:${key}`);
    return raw ? (JSON.parse(raw) as TablePreferences) : {};
  } catch {
    return {};
  }
}

export function writeTablePreferences(key: string | undefined, prefs: TablePreferences): void {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`hf_table_prefs:${key}`, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function readSavedViews(key?: string): SavedTableView[] {
  if (!key || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`hf_saved_views:${key}`);
    const parsed = raw ? (JSON.parse(raw) as SavedTableView[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSavedViews(key: string | undefined, views: SavedTableView[]): void {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`hf_saved_views:${key}`, JSON.stringify(views));
  } catch {
    // ignore
  }
}

export function createSavedViewId(): string {
  return `view_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
