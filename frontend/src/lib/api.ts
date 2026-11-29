import axios, {
  type AxiosAdapter,
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { createSingleFlightAdapter } from "@/lib/api-single-flight";

declare module "axios" {
  export interface AxiosRequestConfig {
    dedupe?: boolean;
  }
}

export type ApiAxiosResponse<T = unknown> = AxiosResponse<T> & {
  apiMessage?: string;
  apiMeta?: Record<string, unknown>;
};

let skipLoginRedirect = false;

export function skipNextLoginRedirect(): void {
  skipLoginRedirect = true;
}

function shouldSkipLoginRedirect(): boolean {
  const shouldSkip = skipLoginRedirect;
  skipLoginRedirect = false;
  return shouldSkip;
}

import { isLandlordHost } from "@/lib/tenant";

function resolveTenantSlugFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname.toLowerCase();
  if (isLandlordHost(host)) return null;

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  if (host.endsWith(`.${rootDomain}`)) {
    const sub = host.slice(0, -(`.${rootDomain}`.length));
    if (sub && !sub.includes(".") && !["www", "api", "apis", "admin", "app", "landlord"].includes(sub)) {
      return sub;
    }
  }
  if (host.endsWith(".localhost")) {
    const sub = host.slice(0, -".localhost".length);
    if (sub && !sub.includes(".") && sub !== "landlord") return sub;
  }
  const stored = window.localStorage.getItem("hf_tenant_slug");
  if (stored) return stored;
  if (host === "localhost" || host === "127.0.0.1") {
    return "demo";
  }
  return null;
}

const api = axios.create({
  baseURL: "/apis/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

const resolveDefaultAdapter = (): AxiosAdapter =>
  axios.getAdapter(axios.defaults.adapter);

api.defaults.adapter = createSingleFlightAdapter(resolveDefaultAdapter);

function unwrapApiEnvelope(response: AxiosResponse): void {
  const payload = response.data;
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !("data" in payload)) {
    return;
  }
  const isEnvelopeA = (payload as { status?: unknown }).status === "success";
  const isEnvelopeB = (payload as { success?: unknown }).success === true;
  if (!isEnvelopeA && !isEnvelopeB) return;

  const p = payload as { data: unknown; message?: string; meta?: unknown };
  response.data = p.data as typeof response.data;
  const r = response as ApiAxiosResponse;
  r.apiMessage = p.message;
  const envelopeMeta = Object.fromEntries(
    Object.entries(payload).filter(([key]) => !["data", "message", "meta", "status", "success", "errors"].includes(key))
  );
  const responseMeta =
    p.meta && typeof p.meta === "object" && !Array.isArray(p.meta)
      ? (p.meta as Record<string, unknown>)
      : {};
  const merged = { ...responseMeta, ...envelopeMeta };
  r.apiMeta = Object.keys(merged).length > 0 ? merged : undefined;
}

function isAuthFlowRequest(config: InternalAxiosRequestConfig | undefined): boolean {
  if (!config?.url) return false;
  const url = String(config.url);
  return url.includes("auth/login") || url.includes("auth/logout");
}

api.interceptors.request.use((config) => {
  const slug = resolveTenantSlugFromLocation();
  if (slug && !config.headers.get("X-Tenant-Slug")) {
    config.headers.set("X-Tenant-Slug", slug);
  }
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    config.headers.delete("Content-Type");
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    unwrapApiEnvelope(response);
    return response;
  },
  (error: AxiosError) => {
    const status = error.response?.status;
    if (
      status === 401 &&
      typeof window !== "undefined" &&
      !isAuthFlowRequest(error.config) &&
      !shouldSkipLoginRedirect() &&
      !window.location.pathname.startsWith("/login")
    ) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.assign(`/login?next=${next}`);
    }
    return Promise.reject(error);
  }
);

export default api;
