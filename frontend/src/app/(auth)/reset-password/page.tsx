"use client";

import * as React from "react";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggleIcon } from "@/components/theme-toggle-icon";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";
import { LogoIcon } from "@/components/shared/logo";
import { useI18n } from "@/context/i18n-context";

function ResetPasswordForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token") || "";
  const initialEmail = searchParams.get("email") || "";

  const [status, setStatus] = useState<"checking" | "valid" | "invalid">("checking");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      setErrorMsg("No reset token provided. Please request a new password reset link.");
      return;
    }

    let isMounted = true;
    const validateToken = async () => {
      try {
        const res = await api.post<{ valid: boolean; email?: string; message?: string }>(
          "/auth/validate-reset-token",
          { token }
        );
        if (!isMounted) return;

        if (res.data?.valid) {
          if (res.data.email) setUserEmail(res.data.email);
          setStatus("valid");
        } else {
          setStatus("invalid");
          setErrorMsg(res.data?.message || "This password reset link is invalid or has expired.");
        }
      } catch (err) {
        if (!isMounted) return;
        setStatus("invalid");
        setErrorMsg(errorMessage(err, "Failed to validate reset link. It may have expired."));
      }
    };

    void validateToken();
    return () => {
      isMounted = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== passwordConfirmation) {
      toast.error(t("auth.passwords_dont_match", "Passwords do not match"));
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/reset-password", {
        token,
        password,
        password_confirmation: passwordConfirmation,
      });

      toast.success(t("auth.password_reset_success", "Password reset successfully. Please sign in."));
      router.replace("/login");
    } catch (err) {
      toast.error(errorMessage(err, "Could not reset password. The link may have expired."));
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
          <CardTitle className="text-xl">{t("auth.set_new_password", "Set new password")}</CardTitle>
          <CardDescription>
            {userEmail ? `Updating password for ${userEmail}` : t("auth.choose_new_password", "Choose a new secure password for your account")}
          </CardDescription>
        </CardHeader>

        {status === "checking" ? (
          <CardContent className="space-y-3 py-6 text-center">
            <Skeleton className="h-4 w-3/4 mx-auto" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <p className="text-xs text-muted-foreground pt-2">{t("auth.verifying_reset_link", "Verifying reset link…")}</p>
          </CardContent>
        ) : status === "invalid" ? (
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 sm:p-4 text-destructive dark:border-destructive/40 dark:bg-destructive/15">
              <AlertTriangle className="size-5 shrink-0 text-destructive mt-0.5" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold leading-tight text-destructive">
                  {t("auth.invalid_or_expired_link", "Invalid or expired link")}
                </h4>
                <p className="mt-1 text-xs text-destructive/90 leading-relaxed">
                  {errorMsg || "The password reset link is invalid or has already been used."}
                </p>
              </div>
            </div>

            <Button asChild className="w-full" variant="default">
              <Link href="/forgot-password">{t("auth.request_new_link", "Request New Link")}</Link>
            </Button>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="size-3.5" />
                {t("auth.back_to_sign_in", "Back to sign in")}
              </Link>
            </div>
          </CardContent>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">{t("auth.new_password", "New Password")}</Label>
                <div className="relative">
                  <Lock className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="ps-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password_confirmation">{t("auth.confirm_new_password", "Confirm New Password")}</Label>
                <div className="relative">
                  <Lock className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="password_confirmation"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    className="ps-9"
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
                <span>{t("auth.update_password", "Update Password")}</span>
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
