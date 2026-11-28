"use client";

import * as React from "react";
import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fingerprint, KeyRound, Mail, Lock, Send } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";
import { getSubdomainFromHost, getTenantRedirectUrl } from "@/lib/tenant";
import { AuthVisualHero } from "@/components/auth/auth-visual-hero";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [tenantName, setTenantName] = useState("");
  const [hasSubdomain, setHasSubdomain] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sub = getSubdomainFromHost(window.location.host);
      if (sub) {
        setHasSubdomain(true);
        setTenantName(sub);
      } else {
        setHasSubdomain(false);
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTenant = tenantName.trim();
    if (!hasSubdomain) {
      if (!cleanTenant) {
        toast.error("Please enter your tenant name.");
        return;
      }
      if (!/^[a-zA-Z0-9]+$/.test(cleanTenant)) {
        toast.error("Tenant name must contain only English letters and numbers.");
        return;
      }
    }

    setLoading(true);
    try {
      const payload: { email: string; password: string; tenant_name?: string } = {
        email,
        password,
      };
      if (cleanTenant) {
        payload.tenant_name = cleanTenant;
      }

      const res = await api.post("/auth/login", payload);
      const slugToStore = (res.data as { tenant?: { slug?: string } })?.tenant?.slug || cleanTenant;
      if (slugToStore && typeof window !== "undefined") {
        window.localStorage.setItem("hf_tenant_slug", slugToStore);
      }

      toast.success("Signed in successfully");
      const redirectUrl = getTenantRedirectUrl(
        slugToStore,
        nextPath.startsWith("/") ? nextPath : "/dashboard"
      );
      if (typeof window !== "undefined") {
        window.location.assign(redirectUrl);
      } else {
        router.replace(redirectUrl);
      }
    } catch (err) {
      toast.error(errorMessage(err, "Invalid email, password, or tenant name"));
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setTenantName("demo");
    setEmail("admin@harness-forge.test");
    setPassword("Password123!");
  };

  return (
    <div className="w-full flex items-center justify-center">
      <DashboardThemeDefault />

      {/* Main Split-Screen Container Card */}
      <div className="relative w-full max-w-5xl rounded-3xl border border-border/80 bg-card shadow-2xl overflow-hidden grid lg:grid-cols-2">
        {/* Left Column: Visual Hero Animation Pane */}
        <div className="hidden lg:flex min-h-[640px]">
          <AuthVisualHero
            title="HarnessForge"
            tagline="Travel is the only purchase that enriches you — in AI agent engineering, HarnessForge is your mission-critical infrastructure."
          />
        </div>

        {/* Right Column: Auth Form Pane */}
        <div className="relative flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-background">
          {/* Top-Right Playful AI Flight Beacon & Trail */}
          <div className="absolute top-6 end-6 pointer-events-none text-primary/60" aria-hidden="true">
            <svg className="size-20" viewBox="0 0 90 60" fill="none">
              <path
                d="M 5 50 C 30 15, 60 15, 80 25"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                className="opacity-50"
              />
              <path
                d="M 78 20 L 88 23 L 82 30 L 78 20 Z"
                fill="currentColor"
                className="text-primary"
              />
            </svg>
          </div>

          <div className="space-y-6">
            {/* Header: Welcome & Subtitle */}
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-primary">
                Welcome
              </h1>
              <p className="text-sm font-medium text-muted-foreground">
                Login with Email
              </p>
            </div>

            {/* Form */}
            <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {/* Tenant Name or Subdomain Badge */}
              {!hasSubdomain ? (
                <div className="space-y-1.5">
                  <Label htmlFor="tenant_name">Tenant name</Label>
                  <div className="relative">
                    <Fingerprint className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="tenant_name"
                      type="text"
                      required
                      autoComplete="organization"
                      placeholder="e.g. demo"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value.replace(/[^a-zA-Z0-9]/g, ""))}
                      className="ps-9"
                      disabled={loading}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    English letters and numbers only.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <Fingerprint className="size-4 text-primary" />
                  <span>
                    Workspace: <strong className="font-semibold text-foreground">{tenantName}</strong>
                  </span>
                </div>
              )}

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">Work Email</Label>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="admin@harness-forge.test"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ps-9"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-muted-foreground hover:text-primary hover:underline transition-colors"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="ps-9"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Demo Credentials Helper */}
              {process.env.NODE_ENV !== "production" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full gap-1.5 text-xs text-muted-foreground hover:text-foreground border-dashed"
                  onClick={fillDemoCredentials}
                  disabled={loading}
                >
                  <KeyRound className="size-3.5" />
                  Fill Demo Credentials (admin@harness-forge.test)
                </Button>
              )}

              {/* Primary Action Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full font-bold uppercase tracking-wider shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all"
                  loading={loading}
                  disabled={loading}
                >
                  LOGIN
                </Button>
              </div>
            </form>

            {/* OR Divider */}
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/80" />
              </div>
              <span className="relative bg-background px-3 text-xs uppercase tracking-wider text-muted-foreground">
                OR
              </span>
            </div>

            {/* Social Logins (Google, GitHub, Enterprise SSO) */}
            <div className="space-y-2">
              <SocialAuthButtons tenantName={tenantName || undefined} disabled={loading} />
            </div>

            {/* Footer Registration Link */}
            <div className="pt-2 text-center text-xs text-muted-foreground">
              Don&apos;t have account?{" "}
              <Link href="/register" className="font-semibold text-foreground hover:text-primary hover:underline transition-colors">
                Register Now
              </Link>
            </div>

            {/* Back to Home Link */}
            <div className="text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Back to HarnessForge
              </Link>
            </div>
          </div>

          {/* Bottom Skyline / Architectural City Motif */}
          <div className="pointer-events-none mt-6 flex items-end justify-between opacity-15 text-primary" aria-hidden="true">
            <svg className="h-12 w-28" viewBox="0 0 120 40" fill="currentColor">
              <rect x="10" y="15" width="16" height="25" rx="1" />
              <rect x="30" y="8" width="18" height="32" rx="1" />
              <rect x="52" y="20" width="14" height="20" rx="1" />
              <polygon points="39,2 33,8 45,8" />
              <circle cx="18" cy="10" r="3" />
              <rect x="70" y="12" width="20" height="28" rx="1" />
              <rect x="94" y="18" width="16" height="22" rx="1" />
            </svg>
            <svg className="h-12 w-28 scale-x-[-1]" viewBox="0 0 120 40" fill="currentColor">
              <rect x="10" y="15" width="16" height="25" rx="1" />
              <rect x="30" y="8" width="18" height="32" rx="1" />
              <rect x="52" y="20" width="14" height="20" rx="1" />
              <polygon points="39,2 33,8 45,8" />
              <circle cx="18" cy="10" r="3" />
              <rect x="70" y="12" width="20" height="28" rx="1" />
              <rect x="94" y="18" width="16" height="22" rx="1" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
