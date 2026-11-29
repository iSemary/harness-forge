"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bot,
  Building2,
  Cpu,
  ExternalLink,
  History,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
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
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import { getLandlordOverview, type LandlordOverviewData } from "@/lib/resources";
import { getTenantRedirectUrl } from "@/lib/tenant";
import { useI18n } from "@/context/i18n-context";

export function LandlordOverview() {
  const { t } = useI18n();
  const [data, setData] = useState<LandlordOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getLandlordOverview();
      setData(res);
    } catch (err) {
      console.error("Failed to fetch landlord overview:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-80" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-2 w-full" />
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <Skeleton className="h-5 w-40" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-64 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const { stats, tenants_by_plan, top_models, chart, recent_tenants, recent_activity } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Building2}
        title={t("landlord.title", "Landlord Fleet Overview")}
        subtitle={t(
          "landlord.subtitle",
          "Global platform telemetry, tenant fleet isolation, AI model catalog, and runtime analytics"
        )}
        actions={
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="action" onClick={() => void load()}>
              <RefreshCw className="size-3.5" />
              {t("common.refresh", "Refresh")}
            </Button>
            <Button type="button" size="action" render={<Link href="/dashboard/tenants" />}>
              <Plus className="size-3.5" />
              {t("common.new_tenant", "New Tenant")}
            </Button>
          </div>
        }
      />

      {/* Top 6 KPI Cards with micro-bar pills and tabular-nums */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("nav.tenants", "Tenants Fleet")}</span>
            <Building2 className="size-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.tenants_count}
            </span>
            <span className="text-xs text-muted-foreground">
              ({stats.active_tenants_count} {t("common.active", "active")})
            </span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress
              value={stats.tenants_count > 0 ? (stats.active_tenants_count / stats.tenants_count) * 100 : 100}
              segments={16}
            />
          </div>
        </Card>

        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("nav.models", "AI Models")}</span>
            <Sparkles className="size-4 text-primary" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.models_count}
            </span>
            <span className="text-xs text-muted-foreground">
              ({stats.active_models_count} {t("common.active", "active")})
            </span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress
              value={stats.models_count > 0 ? (stats.active_models_count / stats.models_count) * 100 : 100}
              segments={16}
            />
          </div>
        </Card>

        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("common.users", "Platform Users")}</span>
            <Users className="size-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.users_count}
            </span>
            <span className="text-xs text-muted-foreground">{t("landlord.across_tenants", "across all tenants")}</span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress value={100} segments={16} />
          </div>
        </Card>

        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("landlord.total_executions", "Total Executions")}</span>
            <Activity className="size-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.executions_count.toLocaleString()}
            </span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress value={stats.success_rate} segments={16} />
          </div>
        </Card>

        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("landlord.tokens_consumed", "Tokens Consumed")}</span>
            <Cpu className="size-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.tokens_total >= 1_000_000
                ? `${(stats.tokens_total / 1_000_000).toFixed(1)}M`
                : stats.tokens_total >= 1_000
                ? `${(stats.tokens_total / 1_000).toFixed(1)}k`
                : stats.tokens_total}
            </span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress value={Math.min(100, (stats.tokens_total / 1_000_000) * 100)} segments={16} />
          </div>
        </Card>

        <Card className="p-4 hover:border-foreground/20 transition-colors">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>{t("landlord.success_rate", "Global Success Rate")}</span>
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {stats.success_rate.toFixed(1)}%
            </span>
            <span className="text-xs text-muted-foreground">
              {stats.avg_duration_ms > 0 ? `${(stats.avg_duration_ms / 1000).toFixed(1)}s ${t("dashboard.avg", "avg")}` : ""}
            </span>
          </div>
          <div className="mt-2.5">
            <SegmentedProgress value={stats.success_rate} segments={16} />
          </div>
        </Card>
      </div>

      {/* Main Charts & Breakdown Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Execution & Token Telemetry Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  {t("landlord.fleet_execution_activity", "Fleet Execution Activity")}
                </CardTitle>
                <CardDescription>
                  {t(
                    "landlord.fleet_activity_desc",
                    "Daily agent executions and token throughput across all tenants"
                  )}
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                {t("common.last_7_days", "Last 7 Days")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} className="text-xs" />
                  <YAxis tickLine={false} axisLine={false} className="text-xs" />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "var(--color-popover)",
                      borderColor: "var(--color-border)",
                      borderRadius: "0.5rem",
                      fontSize: "0.75rem",
                    }}
                  />
                  <Bar dataKey="executions" fill="var(--color-primary)" radius={[4, 4, 0, 0]} name={t("nav.executions", "Executions")} />
                  <Bar dataKey="failed" fill="var(--color-destructive)" radius={[4, 4, 0, 0]} name={t("common.failed", "Failed")} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Fleet Distribution & Top Models */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>{t("landlord.tenants_by_plan", "Tenants by Plan")}</span>
                <Layers className="size-4 text-muted-foreground" />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {Object.keys(tenants_by_plan).length === 0 ? (
                <p className="text-muted-foreground text-center py-2">{t("common.no_records_found", "No records found")}</p>
              ) : (
                Object.entries(tenants_by_plan).map(([plan, count]) => (
                  <div key={plan} className="flex items-center justify-between py-1 border-b border-border/50 last:border-0">
                    <span className="font-medium capitalize text-foreground">{t(`common.${plan}`, plan)}</span>
                    <Badge variant="secondary" size="sm" className="font-mono tabular-nums text-[10px] h-5">
                      {count}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">{t("landlord.top_models", "Top Deployed Models")}</CardTitle>
                <Link href="/dashboard/models" className="text-xs text-primary hover:underline flex items-center gap-0.5">
                  {t("common.view_all", "View all")}
                  <ArrowUpRight className="size-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {top_models.length === 0 ? (
                <p className="text-muted-foreground text-center py-2">{t("common.no_records_found", "No records found")}</p>
              ) : (
                top_models.slice(0, 4).map((tm) => (
                  <div key={tm.model} className="flex items-center justify-between py-1 border-b border-border/50 last:border-0">
                    <span className="font-mono text-muted-foreground truncate max-w-[180px]">{tm.model}</span>
                    <span className="tabular-nums font-mono font-medium">{tm.count} {t("nav.agents", "agents")}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Tenants Fleet & Activity Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Tenants Table */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">{t("landlord.tenant_directory", "Tenant Fleet Directory")}</CardTitle>
                <CardDescription>{t("landlord.tenant_directory_desc", "Recently onboarded workspaces and direct access links")}</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" render={<Link href="/dashboard/tenants" />}>
                {t("common.manage_all", "Manage All")}
                <ArrowUpRight className="size-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-start text-muted-foreground">
                    <th className="pb-2.5 font-medium text-start">{t("tenants.tenant_workspace", "Tenant Workspace")}</th>
                    <th className="pb-2.5 font-medium text-start">{t("common.subdomain", "Subdomain")}</th>
                    <th className="pb-2.5 font-medium text-start">{t("common.plan", "Plan")}</th>
                    <th className="pb-2.5 font-medium text-start">{t("common.status", "Status")}</th>
                    <th className="pb-2.5 font-medium text-end">{t("common.actions", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {recent_tenants.map((tItem) => (
                    <tr key={tItem.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-2.5 font-medium text-foreground">{tItem.name}</td>
                      <td className="py-2.5 font-mono text-muted-foreground">
                        {tItem.slug}.harness-forge.test
                      </td>
                      <td className="py-2.5">
                        <Badge variant="outline" size="sm" className="capitalize text-[10px] h-5">
                          {tItem.plan}
                        </Badge>
                      </td>
                      <td className="py-2.5">
                        <Badge
                          variant={tItem.is_active ? "success" : "secondary"}
                          size="sm"
                          className="text-[10px] h-5"
                        >
                          {t(tItem.is_active ? "common.active" : "common.suspended", tItem.is_active ? "Active" : "Suspended")}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-end">
                        <a
                          href={getTenantRedirectUrl(tItem.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                        >
                          {t("landlord.open_workspace", "Open Workspace")}
                          <ExternalLink className="size-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Recent Platform Audit Activity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">{t("landlord.audit_stream", "Global Audit Stream")}</CardTitle>
                <CardDescription>{t("landlord.audit_stream_desc", "Real-time cross-tenant operations")}</CardDescription>
              </div>
              <Link href="/dashboard/activity-logs" className="text-xs text-primary hover:underline flex items-center gap-0.5">
                {t("landlord.full_logs", "Full logs")}
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {recent_activity.length === 0 ? (
              <p className="text-muted-foreground text-xs text-center py-4">{t("common.no_records_found", "No records found")}</p>
            ) : (
              recent_activity.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-2 border-b border-border/40 pb-2 text-xs last:border-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">
                      <span className="uppercase text-[10px] font-semibold text-primary mr-1">[{log.event}]</span>
                      {log.auditable_type}
                    </p>
                    <p className="truncate text-muted-foreground text-[11px]">{log.actor_email}</p>
                  </div>
                  <div className="shrink-0 text-muted-foreground text-[10px]">
                    <DateTimeCell value={log.created_at} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
