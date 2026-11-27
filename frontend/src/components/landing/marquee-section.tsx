"use client";

import * as React from "react";
import { Marquee } from "@/components/shared/marquee";
import {
  Server,
  Database,
  Terminal,
  Cpu,
  Boxes,
  Zap,
  ShieldCheck,
  Code2,
} from "lucide-react";

export function MarqueeSection() {
  const techStack = [
    { name: "Docker", icon: Boxes },
    { name: "Kubernetes", icon: Server },
    { name: "PostgreSQL 16", icon: Database },
    { name: "pgvector HNSW", icon: Cpu },
    { name: "TypeScript SDK", icon: Code2 },
    { name: "Python 3.12", icon: Terminal },
    { name: "FastAPI Async", icon: Zap },
    { name: "Anthropic Claude", icon: Cpu },
    { name: "OpenAI Compatible", icon: Server },
    { name: "Redis Cache", icon: Database },
    { name: "Apache 2.0 OSS", icon: ShieldCheck },
  ];

  return (
    <section className="py-8 border-y border-border/60 bg-surface-elevated/30 backdrop-blur-xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
          Powered by enterprise open-source foundations & multi-provider harnesses
        </p>
        <Marquee speed={32} pauseOnHover>
          {techStack.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/70 px-4 py-2 font-mono text-xs font-medium text-foreground backdrop-blur-sm transition-colors hover:border-primary/50"
              >
                <Icon className="size-4 text-primary shrink-0" />
                <span>{item.name}</span>
              </div>
            );
          })}
        </Marquee>
      </div>
    </section>
  );
}
