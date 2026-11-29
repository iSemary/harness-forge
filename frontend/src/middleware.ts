import { NextRequest, NextResponse } from "next/server";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test";
const RESERVED_SUBDOMAINS = new Set([
  "www",
  "api",
  "apis",
  "admin",
  "app",
  "mail",
  "static",
  "auth",
]);

export function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = req.headers.get("host") || "";
  const cleanHost = host.split(":")[0].toLowerCase();

  // Determine if incoming request is on landlord portal or a tenant subdomain
  const isLandlord =
    cleanHost === `landlord.${ROOT_DOMAIN.toLowerCase()}` ||
    cleanHost === "landlord.localhost" ||
    cleanHost === "landlord";

  let tenantSlug: string | null = null;
  const suffix = `.${ROOT_DOMAIN.toLowerCase()}`;

  if (isLandlord) {
    // Landlord portal mode: no tenant scoping
  } else if (cleanHost.endsWith(suffix)) {
    const candidate = cleanHost.slice(0, -suffix.length);
    if (!candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      tenantSlug = candidate;
    }
  } else if (cleanHost.endsWith(".localhost")) {
    const candidate = cleanHost.slice(0, -".localhost".length);
    if (!candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      tenantSlug = candidate;
    }
  }

  // If on root domain without subdomain and not landlord, check hf_tenant_slug cookie
  if (!isLandlord && !tenantSlug) {
    const cookieSlug = req.cookies.get("hf_tenant_slug")?.value;
    if (cookieSlug && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(cookieSlug)) {
      tenantSlug = cookieSlug;
    }
  }

  // Pass tenant slug or landlord portal flag in custom headers for Server Components
  const requestHeaders = new Headers(req.headers);
  if (isLandlord) {
    requestHeaders.set("x-portal-mode", "landlord");
  } else if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }

  // Routing logic:
  // 1. If hitting landlord or tenant subdomain and accessing root '/', redirect/rewrite to /dashboard
  if ((isLandlord || tenantSlug) && url.pathname === "/") {
    return NextResponse.rewrite(new URL(`/dashboard`, req.url), {
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 2. Allow normal route flow while forwarding the tenant header
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     * - api routes (handled directly or proxied)
     */
    "/((?!_next/static|_next/image|favicon.ico|api/|apis/|docs|redoc|openapi.json|health|ready|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
