"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Cpu,
  Database,
  ExternalLink,
  Hammer,
  Layers,
  MessageSquareCode,
  Save,
  Settings,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { ActivityLogButton } from "@/components/activity-log-button";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/context/i18n-context";
import { KnowledgeBaseTab } from "@/features/knowledge-base";
import { PlaygroundTab } from "@/features/playground";
import { agentsApi, type AgentRow } from "@/lib/resources";
import { cn } from "@/lib/utils";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function AgentDetailPage({ params }: PageProps) {
  const { id } = React.use(params);
  const { t, isRTL } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "playground";
  const [activeTab, setActiveTab] = useState(initialTab);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("tab", val);
    router.replace(`?${nextParams.toString()}`, { scroll: false });
  };

  const [agent, setAgent] = useState<AgentRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Settings form local state
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.2);

  const fetchAgent = React.useCallback(async () => {
    try {
      const data = await agentsApi.get(id);
      setAgent(data);
      setName(data.name);
      setRole(data.role);
      setSystemPrompt(data.system_prompt || "");
      setTemperature(data.temperature ?? 0.2);
    } catch (err: any) {
      toast.error(err?.message || t("agents.load_failed", "Failed to load agent details"));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    fetchAgent();
  }, [fetchAgent]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(t("agents.name_required", "Agent name is required"));
      return;
    }
    setSavingSettings(true);
    try {
      const updated = await agentsApi.update(id, {
        name,
        role,
        system_prompt: systemPrompt,
        temperature: Number(temperature),
      });
      setAgent(updated);
      toast.success(t("agents.settings_saved", "Agent settings updated successfully"));
    } catch (err: any) {
      toast.error(err?.message || t("agents.save_failed", "Failed to update agent settings"));
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading && !agent) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
        <Skeleton className="h-10 w-80 rounded-lg" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-border bg-card space-y-3">
        <Bot className="size-10 text-muted-foreground" />
        <p className="text-base font-semibold">{t("agents.not_found", "Agent Not Found")}</p>
        <Button variant="outline" size="action" render={<Link href="/dashboard/agents" />}>
          <ArrowLeft className={cn("size-4 me-1.5", isRTL && "rotate-180")} />
          {t("agents.back_to_agents", "Back to Agents")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="mt-0.5"
            render={<Link href="/dashboard/agents" />}
          >
            <ArrowLeft className={cn("size-4", isRTL && "rotate-180")} />
          </Button>

          <div className="space-y-1">
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">{agent.name}</h1>
              <Badge
                variant={agent.status === "active" ? "success" : "secondary"}
                size="sm"
                className="text-[10px] h-5 capitalize"
              >
                {agent.status}
              </Badge>
              <Badge variant="outline" size="sm" className="font-mono text-[10px] h-5">
                {agent.model}
              </Badge>
              <CopyableId value={agent.uuid.slice(0, 8)} copyValue={agent.uuid} />
            </div>
            <p className="text-xs text-muted-foreground">{agent.role}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="action"
            render={<Link href={`/dashboard/agent-builder?agentId=${agent.id}`} />}
            className="gap-1.5"
          >
            <Hammer className="size-3.5" />
            <span>{t("agents.open_in_builder", "Open in Agent Builder")}</span>
          </Button>
          <ActivityLogButton auditableType="Agent" auditableId={agent.uuid} />
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="bg-zinc-100 dark:bg-zinc-800/80 p-1 rounded-lg">
          <TabsTrigger value="playground" className="text-xs font-medium gap-1.5">
            <MessageSquareCode className="size-3.5" />
            {t("playground.title", "Playground")}
          </TabsTrigger>
          <TabsTrigger value="knowledge-base" className="text-xs font-medium gap-1.5">
            <Database className="size-3.5" />
            {t("nav.knowledge_base", "Knowledge Base")}
          </TabsTrigger>
          <TabsTrigger value="overview" className="text-xs font-medium gap-1.5">
            <Bot className="size-3.5" />
            {t("common.overview", "Overview")}
          </TabsTrigger>
          <TabsTrigger value="settings" className="text-xs font-medium gap-1.5">
            <Settings className="size-3.5" />
            {t("common.settings", "Settings")}
          </TabsTrigger>
        </TabsList>

        {/* 1. Playground Tab Content (Default) */}
        <TabsContent value="playground" className="pt-2">
          <PlaygroundTab agentId={agent.uuid} agent={agent} onAgentUpdated={setAgent} />
        </TabsContent>

        {/* 2. Knowledge Base Tab Content */}
        <TabsContent value="knowledge-base" className="pt-2">
          <KnowledgeBaseTab agentId={agent.uuid} />
        </TabsContent>

        {/* 2. Overview Tab Content */}
        <TabsContent value="overview" className="pt-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="rounded-xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xs md:col-span-2">
              <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
                <CardTitle className="text-sm font-semibold">
                  {t("agents.system_prompt", "System Prompt & Instructions")}
                </CardTitle>
                <CardDescription className="text-xs">
                  {t("agents.system_prompt_desc", "Baseline instruction prompt passed to the LLM runtime.")}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800/80 p-4 font-mono text-xs leading-relaxed text-foreground whitespace-pre-wrap select-text">
                  {agent.system_prompt || t("agents.no_prompt", "No system prompt configured.")}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xs space-y-4 p-5">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">{t("agents.model", "LLM Model")}</span>
                <p className="font-mono text-sm font-semibold text-foreground">{agent.model}</p>
              </div>

              <div className="space-y-1 border-t border-zinc-100 dark:border-zinc-900 pt-3">
                <span className="text-xs font-medium text-muted-foreground">{t("agents.temperature", "Temperature")}</span>
                <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{agent.temperature}</p>
              </div>

              <div className="space-y-1 border-t border-zinc-100 dark:border-zinc-900 pt-3">
                <span className="text-xs font-medium text-muted-foreground">{t("agents.created_at", "Created At")}</span>
                <div className="text-xs text-foreground">
                  <DateTimeCell value={agent.created_at} />
                </div>
              </div>

              <div className="space-y-1 border-t border-zinc-100 dark:border-zinc-900 pt-3">
                <span className="text-xs font-medium text-muted-foreground">{t("agents.last_updated", "Last Updated")}</span>
                <div className="text-xs text-foreground">
                  <DateTimeCell value={agent.updated_at} />
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* 3. Settings Tab Content */}
        <TabsContent value="settings" className="pt-2">
          <Card className="rounded-xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xs max-w-3xl">
            <CardHeader className="pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <CardTitle className="text-sm font-semibold">
                {t("agents.agent_settings", "Agent Configuration")}
              </CardTitle>
              <CardDescription className="text-xs">
                {t("agents.agent_settings_desc", "Update agent metadata, operational role, and prompt instructions.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-foreground">{t("agents.name", "Agent Name")}</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 text-xs"
                    disabled={savingSettings}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-medium text-foreground">{t("agents.role", "Role")}</Label>
                  <Input
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-9 text-xs"
                    disabled={savingSettings}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-medium text-foreground">{t("agents.temperature", "Temperature")}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="h-9 text-xs tabular-nums"
                    disabled={savingSettings}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-medium text-foreground">{t("agents.system_prompt", "System Prompt")}</Label>
                  <Textarea
                    rows={6}
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    className="text-xs font-mono"
                    disabled={savingSettings}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="dark" size="action" loading={savingSettings}>
                    <Save className="size-4 me-1.5" />
                    {t("common.save_changes", "Save Changes")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
