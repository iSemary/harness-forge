"use client";

import React, { useEffect, useState } from "react";
import { Bell, Globe, Save, Settings, Shield } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SearchablePaginatedSelect } from "@/components/ui/searchable-paginated-select";
import { MediaUploader } from "@/components/media-uploader";
import { useTenantBranding } from "@/context/tenant-branding-context";
import { useI18n } from "@/context/i18n-context";
import { errorMessage } from "@/lib/error-copy";
import { getTenantSettings, updateTenantSettings, listAIModels, getAIModel, type AIModelRow } from "@/lib/resources";

export default function SettingsPage() {
  const { applySettings, refresh: refreshBranding } = useTenantBranding();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, unknown>>({
    workspace_name: "Demo Organization",
    branding_logo: null,
    branding_logo_media_id: null,
    timezone: "UTC",
    default_model: "gpt-4o",
    max_tokens_per_run: "16000",
    audit_logging_enabled: true,
    email_notifications: true,
    webhook_alerts: false,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getTenantSettings();
        if (active && data && Object.keys(data).length > 0) {
          setSettings((prev) => ({ ...prev, ...data }));
        }
      } catch {
        // use defaults
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateTenantSettings(settings);
      setSettings((prev) => ({ ...prev, ...updated }));
      applySettings(updated);
      void refreshBranding();
      toast.success(t("settings.settings_saved", "Settings saved"));
    } catch (err) {
      toast.error(errorMessage(err, "Failed to save settings"));
    } finally {
      setSaving(false);
    }
  };

  const setVal = (key: string, value: unknown) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
        <Card>
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-60" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-10 rounded-md" />
              <Skeleton className="h-10 rounded-md" />
            </div>
            <Skeleton className="h-16 rounded-md" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings}
        title={t("settings.title", "Settings")}
        subtitle={t(
          "settings.subtitle",
          "Configure workspace preferences, runtime defaults, and notification channels"
        )}
        actions={
          <Button type="button" size="action" loading={saving} onClick={() => void handleSave()}>
            <Save />
            {t("common.save_changes", "Save Changes")}
          </Button>
        }
      />

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            <Globe className="size-3.5" />
            {t("settings.tab_general", "General")}
          </TabsTrigger>
          <TabsTrigger value="runtime">
            <Shield className="size-3.5" />
            {t("settings.tab_runtime", "Runtime & Security")}
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="size-3.5" />
            {t("settings.tab_notifications", "Notifications")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("settings.workspace_branding", "Workspace Branding")}</CardTitle>
              <CardDescription>
                {t(
                  "settings.branding_desc",
                  "Customize your organization logo displayed in the navigation sidebar and interface."
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{t("settings.org_logo", "Organization Logo")}</Label>
                <MediaUploader
                  value={
                    settings.branding_logo
                      ? {
                          id: String(settings.branding_logo_media_id ?? ""),
                          uuid: String(settings.branding_logo_media_id ?? ""),
                          url: String(settings.branding_logo),
                          name: "Organization Logo",
                        }
                      : null
                  }
                  onChange={(media) => {
                    const nextLogo = media?.url ?? null;
                    const nextId = media?.id ?? null;
                    setVal("branding_logo", nextLogo);
                    setVal("branding_logo_media_id", nextId);
                    applySettings({ branding_logo: nextLogo, branding_logo_media_id: nextId });
                  }}
                  variant="avatar"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
                  maxSize={5}
                  aspectHint="1:1"
                  hint="Square PNG, JPG, WebP, or SVG (max 5 MB). Appears in the navigation sidebar."
                  accessLevel="public"
                  folder="branding"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("settings.workspace_profile", "Workspace Profile")}</CardTitle>
              <CardDescription>
                {t("settings.profile_desc", "General configuration for this tenant workspace")}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="workspace_name">
                  {t("settings.workspace_name", "Workspace Display Name")}
                </Label>
                <Input
                  id="workspace_name"
                  value={String(settings.workspace_name ?? "")}
                  onChange={(e) => setVal("workspace_name", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">{t("settings.timezone", "Timezone")}</Label>
                <Select
                  value={String(settings.timezone ?? "UTC")}
                  onValueChange={(v) => setVal("timezone", v)}
                >
                  <SelectTrigger id="timezone" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="America/New_York">America/New_York</SelectItem>
                    <SelectItem value="Europe/London">Europe/London</SelectItem>
                    <SelectItem value="Europe/Cairo">Europe/Cairo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="runtime">
          <Card>
            <CardHeader>
              <CardTitle>{t("settings.runtime_title", "Agent Runtime & Security")}</CardTitle>
              <CardDescription>
                {t(
                  "settings.runtime_desc",
                  "Default model selection, token guardrails, and audit retention"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="default_model">
                    {t("settings.default_model", "Default Model")}
                  </Label>
                  <SearchablePaginatedSelect
                    value={String(settings.default_model ?? "gpt-4.1")}
                    onChange={(v) => setVal("default_model", v ?? "gpt-4.1")}
                    placeholder="Select default model..."
                    searchPlaceholder="Search 90+ models..."
                    fetchPage={async ({ page, perPage, search }) => {
                      const res = await listAIModels({ page, per_page: perPage, search });
                      return {
                        items: res.data,
                        total: res.meta.total,
                        page: res.meta.current_page,
                        per_page: res.meta.per_page,
                        total_pages: res.meta.last_page,
                      };
                    }}
                    resolveOption={async (val) => {
                      try {
                        const m = await getAIModel(val);
                        if (!m) return { value: val, label: val };
                        return {
                          value: m.model_id,
                          label: m.name,
                          description: `${m.context_window >= 1000 ? Math.round(m.context_window / 1000) + "k" : m.context_window} ctx • ${m.capabilities.join(", ")}`,
                          badge: m.provider,
                        };
                      } catch {
                        return { value: val, label: val };
                      }
                    }}
                    getOptionValue={(m: any) => m.model_id}
                    getOptionLabel={(m: any) => m.name}
                    getOptionDescription={(m: any) =>
                      m.context_window
                        ? `${m.context_window >= 1000 ? Math.round(m.context_window / 1000) + "k" : m.context_window} ctx • ${m.capabilities?.join(", ") ?? ""}`
                        : undefined
                    }
                    getOptionBadge={(m: any) => m.provider}
                    pageSize={10}
                    size="default"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="max_tokens">
                    {t("settings.max_tokens", "Max Tokens Per Execution")}
                  </Label>
                  <Input
                    id="max_tokens"
                    type="number"
                    value={String(settings.max_tokens_per_run ?? "16000")}
                    onChange={(e) => setVal("max_tokens_per_run", e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                <div>
                  <p className="text-sm font-medium">
                    {t("settings.audit_logging", "Immutable Audit Logging")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "settings.audit_desc",
                      "Record all create, update, delete, and restore operations"
                    )}
                  </p>
                </div>
                <Switch
                  checked={Boolean(settings.audit_logging_enabled)}
                  onCheckedChange={(c) => setVal("audit_logging_enabled", c)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>{t("settings.alert_channels", "Alert Channels")}</CardTitle>
              <CardDescription>
                {t(
                  "settings.alert_desc",
                  "Control how execution failures and quota alerts are delivered"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                <div>
                  <p className="text-sm font-medium">
                    {t("settings.email_notifications", "Email Notifications")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.email_desc", "Send summary alerts to workspace admins")}
                  </p>
                </div>
                <Switch
                  checked={Boolean(settings.email_notifications)}
                  onCheckedChange={(c) => setVal("email_notifications", c)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                <div>
                  <p className="text-sm font-medium">
                    {t("settings.webhook_alerts", "Webhook Alerts")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "settings.webhook_desc",
                      "Emit signed JSON events on failed agent executions"
                    )}
                  </p>
                </div>
                <Switch
                  checked={Boolean(settings.webhook_alerts)}
                  onCheckedChange={(c) => setVal("webhook_alerts", c)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
