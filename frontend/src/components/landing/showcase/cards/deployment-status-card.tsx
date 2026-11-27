"use client";

import * as React from "react";
import { Server, Copy, Check } from "lucide-react";
import { CountUp } from "@/components/shared/count-up";

export function DeploymentStatusCard() {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText("https://demo.harness-forge.test/apis/v1");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex h-full flex-col justify-between select-none font-mono">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Server className="size-4 text-primary" />
          <span className="text-xs font-bold text-foreground">
            Runtime Cluster
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-semibold">
          <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
          <span><CountUp to={3} />/<CountUp to={3} /> Replicas Healthy</span>
        </span>
      </div>

      <div className="my-3 space-y-2 text-xs">
        {/* Endpoint */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2.5">
          <span className="text-[10px] text-muted-foreground block mb-1">
            Production REST & WebSocket Gateway
          </span>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-primary truncate font-semibold">
              https://demo.harness-forge.test/apis/v1
            </span>
            <button
              onClick={handleCopy}
              className="text-muted-foreground hover:text-foreground p-1 transition-colors"
              title="Copy endpoint"
              type="button"
            >
              {copied ? (
                <Check className="size-3.5 text-emerald-400" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Specs with counting metrics */}
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="rounded border border-border/50 bg-surface-elevated/50 p-2 text-center">
            <span className="text-muted-foreground block">Cluster Uptime</span>
            <span className="text-foreground font-bold text-xs">
              <CountUp to={99.99} decimals={2} suffix="%" />
            </span>
          </div>
          <div className="rounded border border-border/50 bg-surface-elevated/50 p-2 text-center">
            <span className="text-muted-foreground block">Avg Latency</span>
            <span className="text-emerald-400 font-bold text-xs">
              <CountUp to={42} suffix="ms" />
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Worker: celery-async</span>
        <span className="text-emerald-400 font-semibold">Sub-second ready</span>
      </div>
    </div>
  );
}
