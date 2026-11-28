"use client";

import * as React from "react";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import api from "@/lib/api";
import { errorMessage } from "@/lib/error-copy";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Button } from "@/components/ui/button";
import { getTenantRedirectUrl } from "@/lib/tenant";

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const provider = searchParams.get("provider") || "google";
  const code = searchParams.get("code");
  const stateRaw = searchParams.get("state") || "";

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorText, setErrorText] = useState<string>("");

  useEffect(() => {
    if (!code) {
      setStatus("error");
      setErrorText("No authorization code was provided by the authentication provider.");
      return;
    }

    let tenantName: string | undefined;
    try {
      const stateParams = new URLSearchParams(stateRaw);
      tenantName = stateParams.get("tenant_name") || undefined;
    } catch {
      // Ignore state parse errors
    }

    async function handleExchange() {
      try {
        const res = await api.post(`/auth/oauth/${provider}/callback`, {
          code,
          tenant_name: tenantName,
        });

        const slugToStore =
          (res.data as { data?: { tenant?: { slug?: string } } })?.data?.tenant?.slug ||
          (res.data as { tenant?: { slug?: string } })?.tenant?.slug ||
          tenantName ||
          "demo";

        if (typeof window !== "undefined") {
          window.localStorage.setItem("hf_tenant_slug", slugToStore);
        }

        setStatus("success");
        toast.success("Signed in successfully via " + provider);

        const redirectUrl = getTenantRedirectUrl(slugToStore, "/dashboard");
        setTimeout(() => {
          if (typeof window !== "undefined") {
            window.location.assign(redirectUrl);
          } else {
            router.replace(redirectUrl);
          }
        }, 800);
      } catch (err: unknown) {
        setStatus("error");
        const msg = errorMessage(err, "Failed to authenticate with " + provider);
        setErrorText(msg);
        toast.error(msg);
      }
    }

    void handleExchange();
  }, [code, provider, stateRaw, router]);

  return (
    <div className="flex w-full flex-col items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 shadow-xl text-center space-y-4">
        {status === "loading" && (
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <DotmSquare4 size={48} dotSize={6} />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Authenticating with {provider.charAt(0).toUpperCase() + provider.slice(1)}...
            </h2>
            <p className="text-xs text-muted-foreground">
              Exchanging credentials and establishing your secure tenant session.
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <CheckCircle2 className="size-12 text-emerald-500 animate-bounce" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Authentication Verified!
            </h2>
            <p className="text-xs text-muted-foreground">
              Redirecting you to your isolated tenant dashboard...
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4 py-2">
            <div className="flex justify-center">
              <AlertCircle className="size-12 text-destructive" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Authentication Failed
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {errorText || "Could not complete social sign in. Please try again."}
            </p>
            <div className="pt-2">
              <Button asChild className="w-full">
                <Link href="/login">Back to Login</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackHandler />
    </Suspense>
  );
}
