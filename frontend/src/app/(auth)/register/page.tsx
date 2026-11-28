"use client";

import * as React from "react";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Mail, Fingerprint, Globe, Lock } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";
import { getTenantRedirectUrl } from "@/lib/tenant";
import { AuthVisualHero } from "@/components/auth/auth-visual-hero";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";

function cleanAlphanumeric(text: string): string {
  return text.replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);
}

function RegisterForm() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [loading, setLoading] = useState(false);

  const handleWorkspaceNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = cleanAlphanumeric(e.target.value);
    setWorkspaceName(val);
    if (!slugManuallyEdited) {
      setWorkspaceSlug(val.toLowerCase());
    }
  };

  const handleWorkspaceSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSlugManuallyEdited(true);
    setWorkspaceSlug(cleanAlphanumeric(e.target.value).toLowerCase());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTenant = workspaceName.trim();
    const cleanSlug = workspaceSlug.trim() || cleanTenant.toLowerCase();

    if (!cleanTenant) {
      toast.error("Tenant name is required.");
      return;
    }
    if (!/^[a-zA-Z0-9]+$/.test(cleanTenant)) {
      toast.error("Tenant name must contain only English letters and numbers.");
      return;
    }
    if (!/^[a-zA-Z0-9]+$/.test(cleanSlug)) {
      toast.error("Tenant subdomain must contain only English letters and numbers.");
      return;
    }

    if (password !== passwordConfirmation) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/register", {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        workspace_name: cleanTenant,
        workspace_slug: cleanSlug,
      });

      const slugToStore = (res.data as { tenant?: { slug?: string } })?.tenant?.slug || cleanSlug;
      if (slugToStore && typeof window !== "undefined") {
        window.localStorage.setItem("hf_tenant_slug", slugToStore);
      }

      toast.success("Workspace created! Welcome to HarnessForge.");
      const redirectUrl = getTenantRedirectUrl(slugToStore, "/dashboard");
      if (typeof window !== "undefined") {
        window.location.assign(redirectUrl);
      } else {
        router.replace(redirectUrl);
      }
    } catch (err) {
      toast.error(errorMessage(err, "Could not complete registration. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex items-center justify-center">
      <DashboardThemeDefault />

      {/* Main Split-Screen Container Card */}
      <div className="relative w-full max-w-5xl rounded-3xl border border-border/80 bg-card shadow-2xl overflow-hidden grid lg:grid-cols-2">
        {/* Left Column: Visual Hero Animation Pane */}
        <div className="hidden lg:flex min-h-[720px]">
          <AuthVisualHero
            title="HarnessForge"
            tagline="Build, customize, and orchestrate autonomous AI agents with dedicated multi-tenant subdomain isolation."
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
                Create Account
              </h1>
              <p className="text-sm font-medium text-muted-foreground">
                Sign up with Email
              </p>
            </div>

            {/* Registration Form */}
            <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {/* Full Name */}
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <div className="relative">
                  <User className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Alex Mercer"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="ps-9"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Work Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">Work Email</Label>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="alex@acmecorp.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ps-9"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Tenant Name and Subdomain in 2 columns on sm screens */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="workspaceName">Tenant Name</Label>
                  <div className="relative">
                    <Fingerprint className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="workspaceName"
                      type="text"
                      required
                      placeholder="e.g. AcmeCorp"
                      value={workspaceName}
                      onChange={handleWorkspaceNameChange}
                      className="ps-9"
                      disabled={loading}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    English letters and numbers.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="workspaceSlug">Subdomain</Label>
                  <div className="relative">
                    <Globe className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="workspaceSlug"
                      type="text"
                      required
                      placeholder="acmecorp"
                      value={workspaceSlug}
                      onChange={handleWorkspaceSlugChange}
                      className="ps-9 font-mono text-xs"
                      disabled={loading}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate font-mono">
                    .{process.env.NEXT_PUBLIC_ROOT_DOMAIN || "harness-forge.test"}
                  </p>
                </div>
              </div>

              {/* Password & Confirm Password in 2 columns on sm screens */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="password"
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="ps-9"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="passwordConfirmation">Confirm Password</Label>
                  <div className="relative">
                    <Lock className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="passwordConfirmation"
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder="••••••••••••"
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      className="ps-9"
                      disabled={loading}
                    />
                  </div>
                </div>
              </div>

              {/* Primary Action Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full font-bold uppercase tracking-wider shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all"
                  loading={loading}
                  disabled={loading}
                >
                  CREATE ACCOUNT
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
              <SocialAuthButtons tenantName={workspaceSlug || workspaceName || undefined} disabled={loading} />
            </div>

            {/* Footer Login Link */}
            <div className="pt-2 text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-foreground hover:text-primary hover:underline transition-colors">
                Log In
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

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
