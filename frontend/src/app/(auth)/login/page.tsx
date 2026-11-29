"use client";

import * as React from "react";
import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fingerprint, KeyRound, Mail, Lock, Send, Shield } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";
import { getSubdomainFromHost, getTenantRedirectUrl, isLandlordHost } from "@/lib/tenant";
import { AuthVisualHero } from "@/components/auth/auth-visual-hero";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { useI18n } from "@/context/i18n-context";
import { LanguageSwitcher } from "@/components/language-switcher";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const { t } = useI18n();

  const [tenantName, setTenantName] = useState("");
  const [hasSubdomain, setHasSubdomain] = useState(false);
  const [isLandlord, setIsLandlord] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const landlord = isLandlordHost(window.location.host);
      setIsLandlord(landlord);

      if (landlord) {
        setHasSubdomain(true);
        setTenantName("");
      } else {
        const sub = getSubdomainFromHost(window.location.host);
        if (sub) {
          setHasSubdomain(true);
          setTenantName(sub);
        } else {
          setHasSubdomain(false);
        }
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTenant = tenantName.trim();
    if (!isLandlord && !hasSubdomain) {
      if (!cleanTenant) {
        toast.error(t("auth.enter_tenant_name", "Please enter your tenant name."));
        return;
      }
      if (!/^[a-zA-Z0-9]+$/.test(cleanTenant)) {
        toast.error(t("auth.tenant_name_invalid", "Tenant name must contain only English letters and numbers."));
        return;
      }
    }

    setLoading(true);
    try {
      const payload: { email: string; password: string; tenant_name?: string } = {
        email,
        password,
      };
      if (!isLandlord && cleanTenant) {
        payload.tenant_name = cleanTenant;
      }

      const res = await api.post("/auth/login", payload);
      const resData = res.data as { is_landlord?: boolean; tenant?: { slug?: string } };
      
      if (resData.is_landlord || isLandlord) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem("hf_tenant_slug");
        }
        toast.success(t("auth.signed_in_landlord", "Signed into Platform Landlord Portal"));
        const redirectUrl = nextPath.startsWith("/") ? nextPath : "/dashboard";
        if (typeof window !== "undefined") {
          window.location.assign(redirectUrl);
        } else {
          router.replace(redirectUrl);
        }
        return;
      }

      const slugToStore = resData?.tenant?.slug || cleanTenant;
      if (slugToStore && typeof window !== "undefined") {
        window.localStorage.setItem("hf_tenant_slug", slugToStore);
      }

      toast.success(t("auth.signed_in_success", "Signed in successfully"));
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
      toast.error(errorMessage(err, isLandlord ? "Invalid platform admin credentials" : "Invalid email, password, or tenant name"));
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    if (isLandlord) {
      setEmail("admin@harness-forge.test");
      setPassword("Password123!");
    } else {
      setTenantName("demo");
      setEmail("admin@harness-forge.test");
      setPassword("Password123!");
    }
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
          {/* Top-Right Playful AI Flight Beacon & Controls */}
          <div className="absolute top-6 end-6 flex items-center gap-2 z-10">
            <LanguageSwitcher />
            <ThemeToggleIcon />
          </div>

          <div className="space-y-6 pt-2">
            {/* Header: Welcome & Subtitle */}
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-primary">
                {t("auth.welcome", "Welcome")}
              </h1>
              <p className="text-sm font-medium text-muted-foreground">
                {t("auth.login_with_email", "Login with Email")}
              </p>
            </div>

            {/* Form */}
            <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {/* Tenant Name or Subdomain Badge */}
              {isLandlord ? (
                <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary font-medium">
                  <Shield className="size-4 text-primary" />
                  <span>Platform Landlord Portal (landlord)</span>
                </div>
              ) : !hasSubdomain ? (
                <div className="space-y-1.5">
                  <Label htmlFor="tenant_name">{t("auth.tenant_name", "Tenant name")}</Label>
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
                    {t("auth.english_letters_only", "English letters and numbers only.")}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <Fingerprint className="size-4 text-primary" />
                  <span>
                    {t("nav.section_workspace", "Workspace")}: <strong className="font-semibold text-foreground">{tenantName}</strong>
                  </span>
                </div>
              )}

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">{t("auth.work_email", "Work Email")}</Label>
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
                  <Label htmlFor="password">{t("auth.password", "Password")}</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-muted-foreground hover:text-primary hover:underline transition-colors"
                  >
                    {t("auth.forgot_password", "Forgot your password?")}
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

              {/* Demo / Landlord Credentials Helper */}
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
                  {isLandlord
                    ? t("auth.fill_landlord_credentials", "Fill Landlord Admin Credentials (admin@harness-forge.test)")
                    : t("auth.fill_demo_credentials", "Fill Demo Credentials (admin@harness-forge.test)")}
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
                  {t("auth.sign_in", "LOGIN")}
                </Button>
              </div>
            </form>

            {/* OR Divider */}
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/80" />
              </div>
              <span className="relative bg-background px-3 text-xs uppercase tracking-wider text-muted-foreground">
                {t("auth.or", "OR")}
              </span>
            </div>

            {/* Social Logins (Google, GitHub, Enterprise SSO) */}
            <div className="space-y-2">
              <SocialAuthButtons tenantName={tenantName || undefined} disabled={loading} />
            </div>

            {/* Footer Registration Link */}
            <div className="pt-2 text-center text-xs text-muted-foreground">
              {t("auth.dont_have_account", "Don't have account?")}{" "}
              <Link href="/register" className="font-semibold text-foreground hover:text-primary hover:underline transition-colors">
                {t("auth.sign_up", "Register Now")}
              </Link>
            </div>

            {/* Back to Home Link */}
            <div className="text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("auth.back_to_harnessforge", "← Back to HarnessForge")}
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
