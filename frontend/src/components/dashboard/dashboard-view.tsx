"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bot,
  Cpu,
  FolderGit2,
  Hammer,
  LayoutDashboard,
  PlaySquare,
  Plus,
  RefreshCw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { DateTimeCell } from "@/components/date-time-cell";
import { useI18n } from "@/context/i18n-context";
import { getDashboardOverview, type DashboardOverviewData } from "@/lib/resources";

const VIEW_REDIRECTS: Record<string, string> = {
  projects: "/dashboard/projects",
  agents: "/dashboard/agents",
  "agent-builder": "/dashboard/agent-builder",
  executions: "/dashboard/executions",
  tenants: "/dashboard/tenants",
  settings: "/dashboard/settings",
};

export function DashboardView({ tenantSlug }: { tenantSlug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyView = searchParams.get("view");
  const { t } = useI18n();

  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (legacyView && VIEW_REDIRECTS[legacyView]) {
      router.replace(VIEW_REDIRECTS[legacyView]);
    }
  }, [legacyView, router]);

  const load = async () => {
    setLoading(true);
    try {
      const overview = await getDashboardOverview();
      setData(overview);
    } catch {
      // keep fallback null
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (legacyView && VIEW_REDIRECTS[legacyView]) {
    return null;
  }

  const stats = data?.stats ?? {
    projects_count: 0,
    active_agents_count: 0,
    executions_count: 0,
    tokens_total: 0,
    success_rate: 100,
    avg_duration_ms: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        title={t("dashboard.title", `${tenantSlug} Overview`)}
        subtitle={t(
          "dashboard.subtitle",
          "Workspace telemetry, active agents, and recent execution runs"
        )}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={() => void load()}
              loading={loading}
            >
              <RefreshCw />
              {t("common.refresh", "Refresh")}
            </Button>
            <Button type="button" size="action" render={<Link href="/dashboard/projects" />}>
              <Plus />
              {t("common.new_project", "New Project")}
            </Button>
          </>
        }
      />

      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" render={<Link href="/dashboard/projects" />}>
          <FolderGit2 className="size-3.5 text-primary" />
          {t("dashboard.manage_projects", "Manage Projects")}
        </Button>
        <Button type="button" variant="outline" size="sm" render={<Link href="/dashboard/agents" />}>
          <Bot className="size-3.5 text-primary" />
          {t("dashboard.configure_agents", "Configure Agents")}
        </Button>
        <Button type="button" variant="outline" size="sm" render={<Link href="/dashboard/executions" />}>
          <PlaySquare className="size-3.5 text-primary" />
          {t("dashboard.view_executions", "View Executions")}
        </Button>
        <Button type="button" variant="outline" size="sm" render={<Link href="/dashboard/agent-builder" />}>
          <Hammer className="size-3.5 text-primary" />
          {t("nav.agent_builder", "Agent Builder")}
        </Button>
      </div>

      {loading && !data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} size="sm">
                <CardHeader className="space-y-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-7 w-16" />
                </CardHeader>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="space-y-1.5">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3.5 w-60" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-56 w-full rounded-lg" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="space-y-1.5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3.5 w-48" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Bento Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card size="sm">
              <CardHeader>
                <CardDescription>{t("dashboard.total_projects", "Total Projects")}</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.projects_count.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{t("dashboard.workspace_repositories", "Workspace repositories")}</span>
                <FolderGit2 className="size-4 text-primary" />
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>{t("dashboard.active_agents", "Active Agents")}</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.active_agents_count.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{t("dashboard.ready_for_orchestration", "Ready for orchestration")}</span>
                <Bot className="size-4 text-primary" />
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>{t("nav.executions", "Executions")}</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.executions_count.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {stats.success_rate}% {t("dashboard.success_rate", "success rate")}
                </span>
                <Activity className="size-4 text-emerald-500" />
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>{t("dashboard.tokens_processed", "Tokens Processed")}</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.tokens_total.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {t("dashboard.avg", "Avg")} {stats.avg_duration_ms} ms
                </span>
                <Cpu className="size-4 text-primary" />
              </CardContent>
            </Card>
          </div>

          {/* Chart + Recent Executions */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t("dashboard.execution_volume", "Execution Volume")}</CardTitle>
                <CardDescription>
                  {t(
                    "dashboard.execution_volume_desc",
                    "Daily autonomous agent runs across the workspace"
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height={256} minWidth={0}>
                    <BarChart data={data?.chart ?? []}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                      <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" allowDecimals={false} />
                      <RechartsTooltip />
                      <Bar dataKey="executions" name={t("nav.executions", "Executions")} fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{t("dashboard.recent_executions", "Recent Executions")}</CardTitle>
                  <CardDescription>{t("dashboard.recent_executions_desc", "Latest agent runs")}</CardDescription>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" render={<Link href="/dashboard/executions" />}>
                  <ArrowUpRight className="size-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {(data?.recent_executions ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground py-8 text-center">
                    {t("dashboard.no_executions", "No executions recorded yet.")}
                  </p>
                ) : (
                  (data?.recent_executions ?? []).map((exec) => (
                    <div
                      key={exec.uuid}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/70 p-2.5 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-mono font-medium truncate text-foreground">{exec.run_code}</p>
                        <p className="text-muted-foreground">
                          <DateTimeCell value={exec.created_at} />
                        </p>
                      </div>
                      <Badge
                        variant={
                          exec.status === "completed"
                            ? "success"
                            : exec.status === "failed"
                            ? "destructive"
                            : "secondary"
                        }
                        size="sm"
                        className="text-[10px] h-5 capitalize"
                      >
                        {t(`common.${exec.status}`, exec.status)}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
