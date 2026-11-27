"use client";

import * as React from "react";
import { Database } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/shared/count-up";

export function MemoryPanelCard() {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-40px" });
  const shouldReduceMotion = useReducedMotion();

  return (
    <div ref={ref} className="flex h-full flex-col justify-between select-none">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Database className="size-4 text-accent" />
          <span className="text-xs font-bold text-foreground">
            Hybrid Memory & RAG
          </span>
        </div>
        <span className="font-mono text-[10px] text-accent font-semibold">
          pgvector · HNSW
        </span>
      </div>

      <div className="my-3 space-y-3 text-xs">
        {/* Short Term */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Short-Term Scratchpad</span>
            <span className="font-mono text-foreground font-semibold">
              <CountUp to={16400} /> / 32,000 toks
            </span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-border/80 overflow-hidden">
            <motion.div
              initial={shouldReduceMotion ? { width: "52%" } : { width: 0 }}
              animate={isInView ? { width: "52%" } : {}}
              transition={{ duration: 1.2, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-primary to-accent rounded-full"
            />
          </div>
        </div>

        {/* Long Term */}
        <div className="rounded-lg border border-border/60 bg-surface-elevated/70 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Long-Term Chunks Indexed</span>
            <span className="font-mono text-foreground font-semibold">
              <CountUp to={12480} /> chunks
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Cosine similarity: &gt; 0.88</span>
            <span className="text-emerald-400 font-semibold font-mono">9ms lookup</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground font-mono">
        <span>Tenant partition: org_demo</span>
        <span className="text-foreground">AES-256 at rest</span>
      </div>
    </div>
  );
}
