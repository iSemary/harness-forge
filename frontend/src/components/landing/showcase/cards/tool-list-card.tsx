import * as React from "react";
import { Wrench, Globe, Database, Terminal, Shield } from "lucide-react";

export function ToolListCard() {
  const tools = [
    {
      name: "duckduckgo_search",
      icon: Globe,
      type: "Built-in",
      latency: "18ms",
      active: true,
    },
    {
      name: "postgres_read_runner",
      icon: Database,
      type: "Sandboxed SQL",
      latency: "6ms",
      active: true,
    },
    {
      name: "python_code_exec",
      icon: Terminal,
      type: "Docker venv",
      latency: "42ms",
      active: true,
    },
  ];

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Wrench className="size-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">
            Extensible Tool Registry
          </span>
        </div>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Shield className="size-3 text-emerald-400" />
          Sandboxed
        </span>
      </div>

      <div className="my-3 space-y-2">
        {tools.map((t, idx) => {
          const Icon = t.icon;
          return (
            <div
              key={idx}
              className="flex items-center justify-between rounded-lg border border-border/60 bg-surface-elevated/70 p-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="size-3" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold text-foreground">
                    {t.name}
                  </p>
                  <p className="text-[9px] text-muted-foreground">{t.type}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {t.latency}
                </span>
                <span className="size-2 rounded-full bg-emerald-400" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>3 tools attached</span>
        <span className="text-primary hover:underline cursor-pointer">
          + Add custom tool
        </span>
      </div>
    </div>
  );
}
