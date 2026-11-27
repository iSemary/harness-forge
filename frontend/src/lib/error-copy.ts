import axios from "axios";

export function errorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; detail?: string; errors?: Record<string, string[] | string> }
      | undefined;
    if (data?.message && typeof data.message === "string") {
      return data.message;
    }
    if (data?.detail && typeof data.detail === "string") {
      return data.detail;
    }
    if (data?.errors && typeof data.errors === "object") {
      const first = Object.values(data.errors).flat()[0];
      if (typeof first === "string" && first) return first;
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function validationErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {};
  const data = error.response?.data as { errors?: Record<string, string[] | string> } | undefined;
  if (!data?.errors || typeof data.errors !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(data.errors)) {
    const msg = Array.isArray(val) ? val[0] : val;
    if (typeof msg === "string" && msg) out[key] = msg;
  }
  return out;
}
