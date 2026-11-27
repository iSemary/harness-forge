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
import { errorMessage } from "@/lib/error-copy";
import { getTenantSettings, updateTenantSettings } from "@/lib/resources";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, unknown>>({
    workspace_name: "Demo Organization",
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
      toast.success("Settings saved");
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
        title="Settings"
        subtitle="Configure workspace preferences, runtime defaults, and notification channels"
        actions={
          <Button type="button" size="action" loading={saving} onClick={() => void handleSave()}>
            <Save />
            Save Changes
          </Button>
        }
      />

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            <Globe className="size-3.5" />
            General
          </TabsTrigger>
          <TabsTrigger value="runtime">
            <Shield className="size-3.5" />
            Runtime & Security
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="size-3.5" />
            Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Profile</CardTitle>
              <CardDescription>General configuration for this tenant workspace</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="workspace_name">Workspace Display Name</Label>
                <Input
                  id="workspace_name"
                  value={String(settings.workspace_name ?? "")}
                  onChange={(e) => setVal("workspace_name", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Timezone</Label>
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
              <CardTitle>Agent Runtime & Security</CardTitle>
              <CardDescription>Default model selection, token guardrails, and audit retention</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="default_model">Default Model</Label>
                  <Select
                    value={String(settings.default_model ?? "gpt-4o")}
                    onValueChange={(v) => setVal("default_model", v)}
                  >
                    <SelectTrigger id="default_model" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                      <SelectItem value="claude-3-7-sonnet">Claude 3.7 Sonnet</SelectItem>
                      <SelectItem value="gemini-2.5-pro">Gemini 2.5 Pro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="max_tokens">Max Tokens Per Execution</Label>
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
                  <p className="text-sm font-medium">Immutable Audit Logging</p>
                  <p className="text-xs text-muted-foreground">
                    Record all create, update, delete, and restore operations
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
              <CardTitle>Alert Channels</CardTitle>
              <CardDescription>Control how execution failures and quota alerts are delivered</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                <div>
                  <p className="text-sm font-medium">Email Notifications</p>
                  <p className="text-xs text-muted-foreground">
                    Send summary alerts to workspace admins
                  </p>
                </div>
                <Switch
                  checked={Boolean(settings.email_notifications)}
                  onCheckedChange={(c) => setVal("email_notifications", c)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3.5">
                <div>
                  <p className="text-sm font-medium">Webhook Alerts</p>
                  <p className="text-xs text-muted-foreground">
                    Emit signed JSON events on failed agent executions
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
