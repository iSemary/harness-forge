import * as React from "react";
import { GitCommit, Sparkles, Database, ArrowRight, Play } from "lucide-react";

export function AgentFlowCard() {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/90 p-4 shadow-2xs backdrop-blur-md select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="size-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-semibold tracking-tight text-foreground">
            Agent Studio Canvas
          </span>
        </div>
        <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
          v2.4.0 · Graph View
        </span>
      </div>

      {/* Mini Node Graph */}
      <div className="my-3 space-y-2">
        {/* Node 1: Trigger */}
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/70 p-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <Play className="size-3" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-[11px]">User Query Trigger</p>
              <p className="text-[10px] text-muted-foreground">Natural Language Prompt</p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">0ms</span>
        </div>

        <div className="flex justify-center text-muted-foreground/60">
          <ArrowRight className="size-3 rotate-90" />
        </div>

        {/* Node 2: LLM Decision */}
        <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 p-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-md bg-primary text-white flex items-center justify-center">
              <Sparkles className="size-3" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-[11px]">Claude 3.5 Sonnet</p>
              <p className="text-[10px] text-primary">Routing & Tool Selection</p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-primary">142ms</span>
        </div>

        <div className="flex justify-center text-muted-foreground/60">
          <ArrowRight className="size-3 rotate-90" />
        </div>

        {/* Node 3: Tool Execution */}
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/70 p-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-md bg-accent/20 text-accent flex items-center justify-center">
              <Database className="size-3" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-[11px]">PostgreSQL Vector Store</p>
              <p className="text-[10px] text-muted-foreground">Cosine Retrieval (Top 3)</p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">48ms</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
        <span>Execution loop: Synchronous</span>
        <span className="text-emerald-400 font-semibold">Total: 190ms</span>
      </div>
    </div>
  );
}
