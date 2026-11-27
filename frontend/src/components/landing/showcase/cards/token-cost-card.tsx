import * as React from "react";
import { DollarSign, TrendingUp, Cpu } from "lucide-react";

export function TokenCostCard() {
  // 32 micro-bars for telemetry
  const barHeights = [
    30, 45, 60, 40, 75, 90, 65, 80, 50, 70, 85, 95, 60, 40, 55, 75, 85, 100, 70,
    90, 65, 80, 95, 85, 60, 45, 70, 85, 60, 90, 75, 88,
  ];

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-3.5 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Token & Cost Metering
          </span>
        </div>
        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
          -38% vs Direct API
        </span>
      </div>

      <div className="my-2 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              $1.28
            </span>
            <span className="ml-1 text-xs text-muted-foreground">/ 482k tokens</span>
          </div>
          <span className="font-mono text-xs text-primary font-medium">94.2% Cache Hit</span>
        </div>

        {/* Micro-bar pills */}
        <div className="flex h-12 items-end gap-1 overflow-hidden pt-2">
          {barHeights.map((h, i) => (
            <div
              key={i}
              className="w-full rounded-t-sm bg-gradient-to-t from-primary/30 to-accent transition-all duration-300"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Prompt: 382k · Completion: 100k</span>
        <span className="text-foreground font-mono">12.4 tps</span>
      </div>
    </div>
  );
}
