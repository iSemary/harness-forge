"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  Download,
  Bot,
  Activity,
  Cpu,
  Layers,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedPillProgress } from "@/components/ui/segmented-progress";

interface DashboardViewProps {
  tenantSlug: string;
}

export function DashboardView({ tenantSlug }: DashboardViewProps) {
  const [timeframe, setTimeframe] = useState("Last 7 days");
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view");

  const timeframes = ["Last 24 hours", "Last 7 days", "Last 30 days"];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header & Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground capitalize">
              {currentView ? `${currentView.replace("-", " ")} Workspace` : `${tenantSlug} AI Overview`}
            </h1>
            <Badge variant="success" className="gap-1.5 font-mono text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Online</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Autonomous agent execution metrics and tenant workspace telemetry
          </p>
        </div>

        {/* Filter & Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Pill Switcher */}
          <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg border border-border/60 text-xs">
            {timeframes.map((tf) => {
              const isActive = timeframe === tf;
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                    isActive
                      ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>

          {/* Date Picker Button */}
          <button
            type="button"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shadow-2xs"
            title="Date range filter"
          >
            <Calendar className="h-3.5 w-3.5" />
          </button>

          {/* High-Contrast Action Button */}
          <Button variant="primary" size="sm" className="shadow-2xs">
            <Download className="h-3.5 w-3.5" />
            <span>Export Report</span>
          </Button>
        </div>
      </div>

      {/* Signature KPI Metric Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
        {/* Metric 1 */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Cpu className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Tokens Generated
                </span>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-emerald-200 text-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
              99.8% Efficiency
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              1,428,950
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              of 5,000,000 monthly quota
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1 tabular-nums">
              <span>Quota Consumption</span>
              <span className="font-medium text-foreground">28.5%</span>
            </div>
            <SegmentedPillProgress
              totalSegments={36}
              completedSegments={10}
              colorClass="bg-emerald-500"
            />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Activity className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Execution Cycles
                </span>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-blue-200 text-blue-700 bg-blue-50/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800">
              Optimal
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              12,840
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              of 20,000 target
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1 tabular-nums">
              <span>Throughput Progress</span>
              <span className="font-medium text-foreground">64.2%</span>
            </div>
            <SegmentedPillProgress
              totalSegments={36}
              completedSegments={23}
              colorClass="bg-blue-600"
            />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Active Agent Harnesses
                </span>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-amber-200 text-amber-700 bg-amber-50/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800">
              8 Active
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              8
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              of 12 allocated slots
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1 tabular-nums">
              <span>Harness Capacity</span>
              <span className="font-medium text-foreground">66.7%</span>
            </div>
            <SegmentedPillProgress
              totalSegments={36}
              completedSegments={24}
              colorClass="bg-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Main Workspace Template Card */}
      <Card className="border border-border bg-card shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
              <span>Workspace Foundation Ready</span>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              This dashboard shell conforms to <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-foreground">.skills/dashboard-ui/</code> design standards.
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-mono">
            {timeframe}
          </Badge>
        </CardHeader>
        <CardContent className="pt-6 pb-6">
          <div className="rounded-lg border border-dashed border-border p-6 text-center space-y-3 bg-zinc-50/40 dark:bg-zinc-900/40">
            <div className="h-10 w-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h4 className="text-sm font-semibold text-foreground">
                Modular Architecture Established
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Navigation links for Projects, Agents, Agent Builder, Executions, and Settings are registered in the sidebar shell. As backend modules are built out, implement their feature views using the pre-configured design system tokens.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <a
                href="/docs"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-foreground font-medium hover:underline"
              >
                <span>View API Documentation</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
