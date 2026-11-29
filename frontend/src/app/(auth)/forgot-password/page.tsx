"use client";

import * as React from "react";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Fingerprint, Mail } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";
import { LogoIcon } from "@/components/shared/logo";
import { getSubdomainFromHost } from "@/lib/tenant";
import { useI18n } from "@/context/i18n-context";

function ForgotPasswordForm() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [hasSubdomain, setHasSubdomain] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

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
        toast.error(t("auth.tenant_name_required", "Tenant name is required."));
        return;
      }
      if (!/^[a-zA-Z0-9]+$/.test(cleanTenant)) {
        toast.error(t("auth.tenant_name_invalid", "Tenant name must contain only English letters and numbers."));
        return;
      }
    }

    if (!email.trim()) {
      toast.error(t("auth.enter_work_email", "Please enter your work email."));
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/forgot-password", {
        email: email.trim().toLowerCase(),
        tenant_name: cleanTenant,
      });
      setSent(true);
      toast.success(t("auth.reset_email_sent", "Check your email for reset instructions."));
    } catch (err) {
      toast.error(errorMessage(err, "Could not send reset email. Try again later."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col justify-center items-center">
      <DashboardThemeDefault />

      <Card className="w-full max-w-sm shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex size-12 items-center justify-center">
            <LogoIcon size={44} />
          </div>
          <CardTitle className="text-xl">{t("auth.forgot_password_title", "Forgot password")}</CardTitle>
          <CardDescription>
            {sent
              ? t("auth.reset_email_sent", "Instructions have been dispatched to your email address")
              : hasSubdomain
              ? t("auth.forgot_password_desc_email", "Enter your email to receive a password reset link")
              : t("auth.forgot_password_desc_tenant", "Enter your tenant name and email to reset your password")}
          </CardDescription>
        </CardHeader>

        {sent ? (
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-foreground dark:border-emerald-500/20 dark:bg-emerald-950/20">
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold">{t("auth.check_inbox", "Check your inbox")}</h4>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  If an account exists for <strong className="text-foreground">{email}</strong> in workspace <strong className="text-foreground">{tenantName}</strong>, we sent a password reset link.
                </p>
              </div>
            </div>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft className="size-4" />
                {t("auth.back_to_sign_in", "Back to sign in")}
              </Link>
            </div>
          </CardContent>
        ) : (
          <form noValidate onSubmit={(e) => void handleSubmit(e)}>
            <CardContent className="space-y-4">
              {!hasSubdomain ? (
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
                      className="ps-9 font-mono text-sm"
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

              <div className="space-y-1.5">
                <Label htmlFor="email">{t("auth.work_email", "Work Email")}</Label>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ps-9"
                    disabled={loading}
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="mt-4 flex flex-col gap-2">
              <Button
                type="submit"
                className="w-full gap-2"
                loading={loading}
                disabled={loading}
              >
                <span>{t("auth.send_reset_link", "Send Reset Link")}</span>
                <ArrowRight className="size-4" />
              </Button>

              <div className="mt-2 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="size-3.5" />
                  {t("auth.back_to_sign_in", "Back to sign in")}
                </Link>
              </div>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
