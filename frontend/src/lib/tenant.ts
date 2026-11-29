/**
 * Multi-tenant routing and subdomain utility helpers.
 */

export const RESERVED_SUBDOMAINS = new Set([
  "www",
  "api",
  "apis",
  "admin",
  "app",
  "landlord",
  "mail",
  "static",
  "auth",
]);

export function isLandlordHost(host: string): boolean {
  if (!host) return false;
  const cleanHost = host.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  return (
    cleanHost === `landlord.${rootDomain}` ||
    cleanHost === "landlord.localhost" ||
    cleanHost === "landlord"
  );
}

export function getSubdomainFromHost(host: string): string | null {
  const cleanHost = host.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  if (cleanHost.endsWith(`.${rootDomain}`)) {
    const candidate = cleanHost.slice(0, -(`.${rootDomain}`.length));
    if (candidate && !candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      return candidate;
    }
  }
  if (cleanHost.endsWith(".localhost")) {
    const candidate = cleanHost.slice(0, -".localhost".length);
    if (candidate && !candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function getTenantRedirectUrl(subdomain: string, path: string = "/dashboard"): string {
  if (typeof window === "undefined") return path;
  const protocol = window.location.protocol;
  const port = window.location.port ? `:${window.location.port}` : "";
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  const cleanSub = subdomain.trim().toLowerCase();
  const targetPath = path.startsWith("/") ? path : `/${path}`;

  const currentHost = window.location.hostname.toLowerCase();
  // If purely running on localhost / 127.0.0.1 without root domain DNS:
  if (currentHost === "localhost" || currentHost === "127.0.0.1") {
    return targetPath;
  }

  return `${protocol}//${cleanSub}.${rootDomain}${port}${targetPath}`;
}

export function getLandlordUrl(path: string = "/dashboard"): string {
  if (typeof window === "undefined") return path;
  const protocol = window.location.protocol;
  const port = window.location.port ? `:${window.location.port}` : "";
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  const targetPath = path.startsWith("/") ? path : `/${path}`;

  const currentHost = window.location.hostname.toLowerCase();
  if (currentHost === "localhost" || currentHost === "127.0.0.1") {
    return targetPath;
  }

  return `${protocol}//landlord.${rootDomain}${port}${targetPath}`;
}

export function getTenantSlug(): string | null {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname.toLowerCase();
  if (isLandlordHost(host)) return null;

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  if (host.endsWith(`.${rootDomain}`)) {
    const sub = host.slice(0, -(`.${rootDomain}`.length));
    if (sub && !sub.includes(".") && !RESERVED_SUBDOMAINS.has(sub)) {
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

