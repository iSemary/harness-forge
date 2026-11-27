import * as React from "react";
import { Server, CheckCircle2, Copy, ShieldCheck } from "lucide-react";

export function DeploymentStatusCard() {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none font-mono">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Server className="size-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">
            Runtime Cluster
          </span>
        </div>
        <span className="flex items-center gap-1 text-[10px] text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
          3/3 Pods Healthy
        </span>
      </div>

      <div className="my-3 space-y-2 text-xs">
        {/* Endpoint */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2">
          <span className="text-[10px] text-muted-foreground block mb-0.5">
            Production REST / Streaming Gateway
          </span>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-primary truncate">
              https://demo.harness-forge.test/apis/v1
            </span>
            <Copy className="size-3 text-muted-foreground hover:text-foreground cursor-pointer shrink-0 ml-1" />
          </div>
        </div>

        {/* Auth / Container Specs */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="rounded border border-border/40 bg-surface-elevated/40 p-1.5 text-center">
            <span className="text-muted-foreground block">Uptime</span>
            <span className="text-foreground font-semibold">99.99%</span>
          </div>
          <div className="rounded border border-border/40 bg-surface-elevated/40 p-1.5 text-center">
            <span className="text-muted-foreground block">Memory / Replica</span>
            <span className="text-foreground font-semibold">512 MB</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Worker: celery-async</span>
        <span className="text-emerald-400">Sub-second ready</span>
      </div>
    </div>
  );
}
