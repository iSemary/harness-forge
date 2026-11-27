import * as React from "react";
import { Terminal, CheckCircle2, ChevronRight } from "lucide-react";

export function TraceLogCard() {
  const traces = [
    {
      time: "14:28:01.012",
      event: "agent.init",
      tenant: "org_acme",
      status: "200 OK",
      statusColor: "text-emerald-400",
    },
    {
      time: "14:28:01.144",
      event: "model.prompt",
      model: "claude-3-5-sonnet",
      status: "2,140 toks",
      statusColor: "text-primary",
    },
    {
      time: "14:28:01.328",
      event: "tool.call(sql_runner)",
      status: "3 rows",
      statusColor: "text-accent",
    },
    {
      time: "14:28:01.492",
      event: "agent.complete",
      status: "success",
      statusColor: "text-emerald-400",
    },
  ];

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none font-mono">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">
            Live Trace Stream
          </span>
        </div>
        <span className="flex items-center gap-1 text-[10px] text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Streaming
        </span>
      </div>

      <div className="my-3 space-y-2 text-[11px]">
        {traces.map((trace, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between rounded bg-surface-elevated/60 px-2.5 py-1.5 border border-border/40"
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-[10px] text-muted-foreground">{trace.time}</span>
              <span className="font-semibold text-foreground truncate">{trace.event}</span>
            </div>
            <span className={trace.statusColor}>{trace.status}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Trace ID: trc_9f81a0e</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <CheckCircle2 className="size-3" />
          Zero errors
        </span>
      </div>
    </div>
  );
}
