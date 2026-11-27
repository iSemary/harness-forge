/**
 * Multi-tenant routing and subdomain utility helpers.
 */

export function getSubdomainFromHost(host: string): string | null {
  const cleanHost = host.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test").toLowerCase();
  if (cleanHost.endsWith(`.${rootDomain}`)) {
    const candidate = cleanHost.slice(0, -(`.${rootDomain}`.length));
    if (candidate && !candidate.includes(".") && !["www", "api", "apis", "admin", "app"].includes(candidate)) {
      return candidate;
    }
  }
  if (cleanHost.endsWith(".localhost")) {
    const candidate = cleanHost.slice(0, -".localhost".length);
    if (candidate && !candidate.includes(".")) {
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
