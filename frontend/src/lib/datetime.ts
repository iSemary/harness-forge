import { format, isValid, parseISO } from "date-fns";

export function isDateTimeValue(value: unknown): boolean {
  if (typeof value !== "string" || !value.trim()) return false;
  return /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(value.trim());
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return isValid(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = parseISO(value);
  if (isValid(parsed)) return parsed;
  const fallback = new Date(value);
  return isValid(fallback) ? fallback : null;
}

export function formatTableDateTime(value: unknown): string | null {
  const date = toDate(value);
  if (!date) return null;
  return format(date, "yyyy-MM-dd h:mm a").toLowerCase();
}

export function formatFullDateTime(value: unknown): string | null {
  const date = toDate(value);
  if (!date) return null;
  return format(date, "yyyy-MM-dd HH:mm:ss");
}
