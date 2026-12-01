"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import type { ActivityLogStats } from "@/lib/resources";
import {
  ACTIVITY_LOG_KPI_DEFS,
  type ActivityLogKpiDef,
  type TranslateFn,
} from "./config";

/** One KPI card rendered from a KPI def — no per-card JSX anywhere. */
function DynamicKpiCard({
  def,
  stats,
  statsLoading,
  t,
}: {
  def: ActivityLogKpiDef;
  stats: ActivityLogStats;
  statsLoading: boolean;
  t: TranslateFn;
}) {
  const progress = def.progress(stats);
  const Icon = def.icon;
  return (
    <Card
      size="sm"
      className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)]"
    >
      <CardContent className="space-y-2 pt-3 pb-3">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t(def.labelKey, def.labelFallback)}</span>
          <Icon className={def.iconClassName} />
        </div>
        <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {statsLoading ? "—" : def.value(stats).toLocaleString()}
        </div>
        <SegmentedProgress
          value={progress.value}
          max={progress.max}
          segments={36}
          colorClass={def.colorClass}
        />
        <p className="text-[11px] text-muted-foreground">
          {def.description(t, stats)}
        </p>
      </CardContent>
    </Card>
  );
}

export function ActivityLogKpiCards({
  stats,
  statsLoading,
  t,
}: {
  stats: ActivityLogStats;
  statsLoading: boolean;
  t: TranslateFn;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {ACTIVITY_LOG_KPI_DEFS.map((def) => (
        <DynamicKpiCard
          key={def.key}
          def={def}
          stats={stats}
          statsLoading={statsLoading}
          t={t}
        />
      ))}
    </div>
  );
}
