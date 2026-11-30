"use client";

import React, { useState } from "react";
import { AlertCircle, Eye, EyeOff, KeyRound } from "lucide-react";
import { useI18n } from "@/context/i18n-context";
import { ProviderIcon } from "./provider-icons";
import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cloudConnectorsApi, type CloudConnectorRow } from "@/lib/resources";

interface ConnectCredentialsSheetProps {
  connector: CloudConnectorRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (provider: string) => void;
}

export function ConnectCredentialsSheet({
  connector,
  open,
  onOpenChange,
  onSuccess,
}: ConnectCredentialsSheetProps) {
  const { t } = useI18n();
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [displayName, setDisplayName] = useState("");
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!connector) return null;

  const handleFieldChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleSecret = (field: string) => {
    setShowSecret((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await cloudConnectorsApi.submitCredentials(connector.provider, {
        display_name: displayName.trim() || undefined,
        credentials: formData,
      });
      setFormData({});
      setDisplayName("");
      onSuccess(connector.provider);
      onOpenChange(false);
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        err.message ||
        "Credential validation failed.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl flex flex-col p-0 overflow-hidden"
      >
        <SheetHeader className="p-6 border-b border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg border border-border bg-white dark:bg-zinc-800 flex items-center justify-center p-1.5 shadow-2xs">
              <ProviderIcon provider={connector.provider} size={28} />
            </div>
            <div>
              <SheetTitle className="text-base font-semibold">
                {t("cloud_connectors.connect", "Connect")} {connector.name}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                {connector.description}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {t("cloud_connectors.connection_name", "Connection Display Name")}
              </Label>
              <Input
                placeholder={`e.g. Production ${connector.name}`}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-8 text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Optional custom label to distinguish between multiple connections.
              </p>
            </div>

            {connector.credential_schema.map((field) => {
              const isSecret = field.secret || field.type === "password";
              const isVisible = showSecret[field.field];

              if (field.type === "textarea") {
                return (
                  <div key={field.field} className="space-y-1.5">
                    <Label className="text-xs font-medium flex items-center justify-between">
                      <span>
                        {field.label} {field.required && <span className="text-red-500">*</span>}
                      </span>
                      {isSecret && (
                        <button
                          type="button"
                          onClick={() => toggleSecret(field.field)}
                          className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                        >
                          {isVisible ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                          <span>{isVisible ? "Hide Content" : "Show Content"}</span>
                        </button>
                      )}
                    </Label>
                    <Textarea
                      required={field.required}
                      placeholder={field.placeholder}
                      value={formData[field.field] || ""}
                      onChange={(e) => handleFieldChange(field.field, e.target.value)}
                      rows={6}
                      className="font-mono text-xs resize-y"
                    />
                    {field.helper_text && (
                      <p className="text-[11px] text-muted-foreground">{field.helper_text}</p>
                    )}
                  </div>
                );
              }

              if (field.type === "select" && field.options) {
                return (
                  <div key={field.field} className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </Label>
                    <Select
                      value={formData[field.field] || field.default || ""}
                      onValueChange={(val) => handleFieldChange(field.field, val)}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Select an option" />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value} className="text-xs">
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {field.helper_text && (
                      <p className="text-[11px] text-muted-foreground">{field.helper_text}</p>
                    )}
                  </div>
                );
              }

              return (
                <div key={field.field} className="space-y-1.5">
                  <Label className="text-xs font-medium">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </Label>
                  <div className="relative">
                    <Input
                      type={isSecret && !isVisible ? "password" : "text"}
                      required={field.required}
                      placeholder={field.placeholder}
                      value={formData[field.field] || ""}
                      onChange={(e) => handleFieldChange(field.field, e.target.value)}
                      className="h-8 text-xs font-mono pe-8"
                    />
                    {isSecret && (
                      <button
                        type="button"
                        onClick={() => toggleSecret(field.field)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {isVisible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                    )}
                  </div>
                  {field.helper_text && (
                    <p className="text-[11px] text-muted-foreground">{field.helper_text}</p>
                  )}
                </div>
              );
            })}

            <div className="rounded-lg border border-border/80 bg-zinc-50 dark:bg-zinc-900/60 p-3 text-[11px] text-muted-foreground space-y-1.5">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <KeyRound className="size-3.5 text-primary" />
                <span>Zero-Trust Credential Security</span>
              </div>
              <p>
                Credentials are validated on the server and immediately encrypted with AES-256-GCM.
                Raw secret values are never stored in plaintext or exposed across APIs.
              </p>
            </div>
          </div>

          <SheetFooter className="p-4 border-t border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 shrink-0 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button type="submit" size="action" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <DotmSquare4 className="size-4" />
                  <span>Validating & Connecting...</span>
                </>
              ) : (
                <span>{t("cloud_connectors.submit_credentials", "Save & Connect")}</span>
              )}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
