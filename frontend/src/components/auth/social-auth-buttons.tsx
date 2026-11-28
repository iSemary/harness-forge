"use client";

import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import api from "@/lib/api";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";

interface SocialAuthButtonsProps {
  tenantName?: string;
  disabled?: boolean;
}

export function SocialAuthButtons({ tenantName, disabled }: SocialAuthButtonsProps) {
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  const handleOAuth = async (provider: "google" | "github") => {
    if (disabled || loadingProvider) return;

    setLoadingProvider(provider);
    try {
      const params = new URLSearchParams();
      if (tenantName) {
        params.set("tenant_name", tenantName);
      }
      const query = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get(`/auth/oauth/${provider}/authorize${query}`);
      const authUrl = (res.data as { data?: { authorization_url?: string } })?.data?.authorization_url;

      if (authUrl) {
        window.location.assign(authUrl);
      } else {
        toast.info(
          `${provider.charAt(0).toUpperCase() + provider.slice(1)} OAuth is not configured yet. Set ${provider.toUpperCase()}_CLIENT_ID and ${provider.toUpperCase()}_CLIENT_SECRET in your backend/.env file.`
        );
      }
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string; detail?: string } } })?.response?.data?.message ||
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        `${provider.charAt(0).toUpperCase() + provider.slice(1)} OAuth requires configuration in your .env file.`;

      toast.info(errorMsg);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSso = () => {
    toast.info("Enterprise SSO (SAML 2.0 / OIDC) is available on dedicated Enterprise tiers.");
  };

  return (
    <div className="flex items-center justify-center gap-3 w-full">
      {/* Google Button */}
      <button
        type="button"
        onClick={() => void handleOAuth("google")}
        disabled={disabled || Boolean(loadingProvider)}
        aria-label="Continue with Google"
        className="group relative flex h-11 flex-1 items-center justify-center rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/70 hover:border-border transition-all duration-200 active:scale-95 shadow-sm disabled:opacity-50 disabled:pointer-events-none"
      >
        {loadingProvider === "google" ? (
          <DotmSquare4 size={20} dotSize={3} />
        ) : (
          <svg className="size-5 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"
            />
          </svg>
        )}
      </button>

      {/* GitHub Button */}
      <button
        type="button"
        onClick={() => void handleOAuth("github")}
        disabled={disabled || Boolean(loadingProvider)}
        aria-label="Continue with GitHub"
        className="group relative flex h-11 flex-1 items-center justify-center rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/70 hover:border-border transition-all duration-200 active:scale-95 shadow-sm disabled:opacity-50 disabled:pointer-events-none"
      >
        {loadingProvider === "github" ? (
          <DotmSquare4 size={20} dotSize={3} />
        ) : (
          <svg
            className="size-5 fill-foreground transition-transform group-hover:scale-110"
            viewBox="0 0 24 24"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
            />
          </svg>
        )}
      </button>

      {/* Enterprise SSO Button */}
      <button
        type="button"
        onClick={handleSso}
        disabled={disabled || Boolean(loadingProvider)}
        aria-label="Continue with Enterprise SSO"
        title="Enterprise SSO / SAML"
        className="group relative flex h-11 flex-1 items-center justify-center rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/70 hover:border-border transition-all duration-200 active:scale-95 shadow-sm disabled:opacity-50 disabled:pointer-events-none"
      >
        <Shield className="size-5 text-muted-foreground transition-transform group-hover:scale-110 group-hover:text-primary" />
      </button>
    </div>
  );
}
