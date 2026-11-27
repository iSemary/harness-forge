"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/shared/count-up";

export function TokenCostCard() {
  const shouldReduceMotion = useReducedMotion();

  // 28 telemetry bars
  const baseHeights = [
    30, 45, 60, 40, 75, 90, 65, 80, 50, 70, 85, 95, 60, 40, 55, 75, 85, 100, 70,
    90, 65, 80, 95, 85, 60, 75, 88, 92,
  ];

  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (shouldReduceMotion) return;
    const interval = setInterval(() => {
      setTick((t) => (t + 1) % 6);
    }, 800);
    return () => clearInterval(interval);
  }, [shouldReduceMotion]);

  return (
    <div className="flex h-full flex-col justify-between select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-accent" />
          <span className="text-xs font-bold text-foreground">
            Token & Cost Metering
          </span>
        </div>
        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
          -38% vs Direct API
        </span>
      </div>

      <div className="my-2 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
              $<CountUp to={1.28} decimals={2} duration={1.8} />
            </span>
            <span className="ml-1 text-xs text-muted-foreground">/ 482k tokens</span>
          </div>
          <div className="text-right">
            <span className="font-mono text-xs text-primary font-semibold block">
              <CountUp to={94.2} decimals={1} suffix="%" /> Cache Hit
            </span>
            <span className="text-[10px] text-muted-foreground">pgvector KV-cache</span>
          </div>
        </div>

        {/* Micro-bar pills with tick oscillation */}
        <div className="flex h-16 items-end gap-1 overflow-hidden pt-2">
          {baseHeights.map((h, i) => {
            // Give 4-5 bars subtle fluctuating heights
            const isFluctuating = i >= baseHeights.length - 6;
            const variance = isFluctuating ? ((tick + i) % 3) * 6 - 6 : 0;
            const computedHeight = Math.min(100, Math.max(15, h + variance));

            return (
              <motion.div
                key={i}
                initial={shouldReduceMotion ? { height: `${computedHeight}%` } : { height: 0 }}
                animate={{ height: `${computedHeight}%` }}
                transition={{
                  duration: 0.5,
                  delay: shouldReduceMotion ? 0 : i * 0.02,
                  ease: "easeOut",
                }}
                className="w-full rounded-t-sm bg-gradient-to-t from-primary/30 to-accent transition-all duration-300"
              />
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground font-mono">
        <span>Prompt: 382k · Comp: 100k</span>
        <span className="text-foreground font-semibold">12.4 tps</span>
      </div>
    </div>
  );
}
