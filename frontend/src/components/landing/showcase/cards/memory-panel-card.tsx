import * as React from "react";
import { Database, Layers, Search, Cpu } from "lucide-react";

export function MemoryPanelCard() {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Database className="size-3.5 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Hybrid Memory & RAG
          </span>
        </div>
        <span className="font-mono text-[10px] text-accent">pgvector · HNSW</span>
      </div>

      <div className="my-3 space-y-2 text-xs">
        {/* Short Term */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Short-Term Scratchpad</span>
            <span className="font-mono text-foreground font-semibold">16.4k / 32k</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-border overflow-hidden">
            <div className="h-full w-1/2 bg-primary rounded-full" />
          </div>
        </div>

        {/* Long Term */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Long-Term Chunks Indexed</span>
            <span className="font-mono text-foreground font-semibold">12,480 chunks</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Cosine similarity: &gt; 0.88</span>
            <span className="text-emerald-400 font-medium">9ms lookup</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Tenant partition: org_demo</span>
        <span className="text-foreground">AES-256 at rest</span>
      </div>
    </div>
  );
}
