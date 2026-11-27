"use client";

import * as React from "react";
import { Terminal, CheckCircle2 } from "lucide-react";
import { useReducedMotion } from "motion/react";

export function TraceLogCard() {
  const shouldReduceMotion = useReducedMotion();

  const allLogs = [
    { time: "14:28:01.012", event: "agent.init -> tenant_id: org_acme", status: "200 OK", color: "text-emerald-400" },
    { time: "14:28:01.144", event: "model.prompt -> claude-3-5-sonnet", status: "2,140 toks", color: "text-primary" },
    { time: "14:28:01.328", event: "tool.call -> postgres_sql_runner", status: "3 rows", color: "text-accent" },
    { time: "14:28:01.492", event: "memory.recall -> cosine: 0.91", status: "12ms", color: "text-primary" },
    { time: "14:28:01.680", event: "agent.synthesis -> output_stream", status: "success", color: "text-emerald-400" },
  ];

  const [visibleCount, setVisibleCount] = React.useState(shouldReduceMotion ? allLogs.length : 1);

  React.useEffect(() => {
    if (shouldReduceMotion) return;

    const interval = setInterval(() => {
      setVisibleCount((prev) => (prev >= allLogs.length ? 1 : prev + 1));
    }, 1600);

    return () => clearInterval(interval);
  }, [allLogs.length, shouldReduceMotion]);

  return (
    <div className="flex h-full flex-col justify-between select-none font-mono">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-primary" />
          <span className="text-xs font-bold text-foreground">
            Live Observability Stream
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-semibold">
          <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
          Streaming Telemetry
        </span>
      </div>

      <div className="my-3 space-y-2 text-xs">
        {allLogs.slice(0, visibleCount).map((trace, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between rounded-md bg-surface-elevated/70 px-3 py-2 border border-border/50 text-[11px] transition-all"
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-[10px] text-muted-foreground">{trace.time}</span>
              <span className="font-semibold text-foreground truncate">{trace.event}</span>
            </div>
            <span className={`font-mono text-[10px] font-semibold shrink-0 ml-2 ${trace.color}`}>
              {trace.status}
            </span>
          </div>
        ))}
        {/* Blinking Cursor line */}
        <div className="flex items-center gap-2 text-muted-foreground text-[11px] px-1 pt-1">
          <span>&gt; listening for next execution event...</span>
          <span className="inline-block size-2 bg-primary animate-pulse" />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Trace ID: trc_9f81a0e8</span>
        <span className="flex items-center gap-1 text-emerald-400 font-medium">
          <CheckCircle2 className="size-3" />
          Zero errors detected
        </span>
      </div>
    </div>
  );
}
