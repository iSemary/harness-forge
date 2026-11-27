import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";

/**
 * Collapses concurrent identical GET requests into a single in-flight promise.
 */
export function createSingleFlightAdapter(
  getDefaultAdapter: () => AxiosAdapter
): AxiosAdapter {
  const inflight = new Map<string, Promise<AxiosResponse>>();

  return (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const method = (config.method || "get").toUpperCase();
    if (method !== "GET" || config.dedupe === false) {
      return getDefaultAdapter()(config);
    }

    const paramsKey = config.params ? JSON.stringify(config.params) : "";
    const tenantHeader =
      typeof config.headers?.get === "function"
        ? config.headers.get("X-Tenant-Slug")
        : (config.headers as Record<string, unknown> | undefined)?.["X-Tenant-Slug"];
    const key = `${method}:${config.baseURL || ""}:${config.url || ""}:${paramsKey}:${String(tenantHeader || "")}`;

    const existing = inflight.get(key);
    if (existing) {
      return existing;
    }

    const promise = getDefaultAdapter()(config).finally(() => {
      inflight.delete(key);
    });

    inflight.set(key, promise);
    return promise;
  };
}
