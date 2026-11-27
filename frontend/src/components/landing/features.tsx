"use client";

import * as React from "react";
import {
  Workflow,
  Zap,
  Boxes,
  Database,
  BarChart3,
  Server,
  ArrowRight,
  Check,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { SpotlightCard } from "@/components/shared/spotlight-card";
import { Reveal, RevealStagger, RevealItem } from "@/components/shared/reveal";

export function Features() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section id="features" className="scroll-mt-24 py-20 sm:py-28">
      <Container size="wide">
        <Reveal>
          <SectionHeader
            badge="Full Agent Lifecycle"
            title="Complete AI Agent Infrastructure"
            description="From visual graph design to sandboxed execution loops, distributed memory, and continuous evals."
            className="mb-14 sm:mb-20"
          />
        </Reveal>

        {/* Bento Grid Layout with Varied Sizes */}
        <RevealStagger className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Card 1 (Large - Spans 2 cols on lg): Agent Studio */}
          <RevealItem className="lg:col-span-2">
            <SpotlightCard className="flex h-full flex-col justify-between p-8">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <Workflow className="size-6" />
                  </div>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-xs text-primary font-semibold">
                    Studio & Editor
                  </span>
                </div>

                <h3 className="text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  Agent Studio
                </h3>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground max-w-2xl">
                  Visual node graph canvas, natural-language configuration, prompt and instruction
                  editor, custom TypeScript/Python hooks, and multi-model switching.
                </p>

                {/* Animated Studio Preview Graphic */}
                <div className="mt-6 rounded-xl border border-border/80 bg-surface-elevated/80 p-4 font-mono text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-border/60 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-2 text-foreground font-semibold">
                      <Sparkles className="size-3.5 text-primary" />
                      Visual Graph Engine
                    </span>
                    <span className="text-emerald-400">Auto-validating</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg border border-border/60 bg-card p-2.5">
                      <span className="text-[10px] text-muted-foreground block">Instruction</span>
                      <span className="text-xs font-semibold text-foreground">Markdown + Vars</span>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-card p-2.5">
                      <span className="text-[10px] text-muted-foreground block">Providers</span>
                      <span className="text-xs font-semibold text-primary">Claude / GPT / Local</span>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-card p-2.5">
                      <span className="text-[10px] text-muted-foreground block">Custom Logic</span>
                      <span className="text-xs font-semibold text-accent">Python / Node Hook</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-border/60 pt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Interactive visual node graph
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Prompt instruction variables
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Multi-provider model fallback
                </span>
              </div>
            </SpotlightCard>
          </RevealItem>

          {/* Card 2: Agent Runtime Execution Engine */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="flex h-full flex-col justify-between p-8">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                    <Zap className="size-6" />
                  </div>
                  <RefreshCw className="size-4 text-accent animate-spin [animation-duration:8s]" />
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  Agent Runtime
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Sub-millisecond execution engine handling LLM calls, tool calling loops,
                  context management, retries, and long-running tasks.
                </p>

                {/* Animated Loop Diagram */}
                <div className="my-5 rounded-xl border border-border/70 bg-surface-elevated/70 p-3.5 text-center font-mono text-[11px]">
                  <div className="flex items-center justify-center gap-2 text-foreground font-semibold">
                    <span>Input</span>
                    <ArrowRight className="size-3 text-primary" />
                    <span className="text-primary">Reason</span>
                    <ArrowRight className="size-3 text-accent" />
                    <span className="text-accent">Tool</span>
                    <ArrowRight className="size-3 text-emerald-400" />
                    <span className="text-emerald-400">Output</span>
                  </div>
                  <div className="mt-2 text-[10px] text-muted-foreground">
                    Async execution loop with zero blocking
                  </div>
                </div>
              </div>

              <div className="border-t border-border/60 pt-4 text-xs text-muted-foreground space-y-1">
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Automatic retries & backoff
                </p>
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Background async celery queues
                </p>
              </div>
            </SpotlightCard>
          </RevealItem>

          {/* Card 3: Observability & Continuous Evals (Spans 1 col) */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="flex h-full flex-col justify-between p-8">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <BarChart3 className="size-6" />
                  </div>
                  <span className="font-mono text-xs text-emerald-400 font-semibold">
                    Real-time
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  Observability & Evals
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Granular logs, step-by-step traces, token and cost metering, performance metrics,
                  and automated regression testing.
                </p>

                {/* Animated SVG Sparkline */}
                <div className="my-5 rounded-xl border border-border/70 bg-surface-elevated/70 p-3">
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1 font-mono">
                    <span>Latency P95</span>
                    <span className="text-emerald-400">184ms stable</span>
                  </div>
                  <svg className="w-full h-10 overflow-visible" viewBox="0 0 100 30">
                    <motion.path
                      d="M 0,25 Q 15,28 30,12 T 60,18 T 85,6 T 100,10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-primary"
                      initial={shouldReduceMotion ? {} : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 1.8, ease: "easeOut" }}
                    />
                  </svg>
                </div>
              </div>

              <div className="border-t border-border/60 pt-4 text-xs text-muted-foreground space-y-1">
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Token & dollar spend meters
                </p>
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Automated assertion benchmarks
                </p>
              </div>
            </SpotlightCard>
          </RevealItem>

          {/* Card 4: Tools & Sandboxed Integrations */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="flex h-full flex-col justify-between p-8">
              <div>
                <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-5 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                  <Boxes className="size-6" />
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  Tools & Integrations
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Built-in tools, custom sandboxed code runners, REST/GraphQL connectors,
                  and database integration with read-only guards.
                </p>
              </div>

              <div className="mt-6 border-t border-border/60 pt-4 text-xs text-muted-foreground space-y-2">
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Pre-built WebSearch & Bash tools
                </p>
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  OpenAPI / Swagger auto-generation
                </p>
              </div>
            </SpotlightCard>
          </RevealItem>

          {/* Card 5: Hybrid Memory & Vector RAG (Spans 1 col) */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="flex h-full flex-col justify-between p-8">
              <div>
                <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-5 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                  <Database className="size-6" />
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  Memory & Context
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Conversation history, short-term scratchpads, persistent long-term memory,
                  and vector-backed pgvector RAG retrievers.
                </p>
              </div>

              <div className="mt-6 border-t border-border/60 pt-4 text-xs text-muted-foreground space-y-2">
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  pgvector HNSW cosine indexing
                </p>
                <p className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Sliding context compression
                </p>
              </div>
            </SpotlightCard>
          </RevealItem>

          {/* Card 6 (Spans full or large on lg): Deployment & Infrastructure */}
          <RevealItem className="lg:col-span-3">
            <SpotlightCard className="flex flex-col md:flex-row md:items-center justify-between p-8 gap-6">
              <div className="max-w-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex size-11 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                    <Server className="size-5.5" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight text-foreground">
                      Deployment & Infrastructure
                    </h3>
                    <p className="text-xs text-primary font-mono font-medium">
                      Docker Containers · Kubernetes Helm · Strict Multi-Tenancy
                    </p>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Self-hosted on your own cloud or private servers. Secrets management,
                  granular RBAC permission hierarchies, versioning, and high-throughput API gateways.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="rounded-xl border border-border/80 bg-surface-elevated px-4 py-2 text-xs font-mono">
                  <span className="text-muted-foreground block text-[10px]">Zero Vendor Lock-in</span>
                  <span className="text-foreground font-semibold">100% Self-Hostable</span>
                </div>
                <div className="rounded-xl border border-border/80 bg-surface-elevated px-4 py-2 text-xs font-mono">
                  <span className="text-muted-foreground block text-[10px]">Tenancy Isolation</span>
                  <span className="text-emerald-400 font-semibold">Row-Level PostgreSQL</span>
                </div>
              </div>
            </SpotlightCard>
          </RevealItem>
        </RevealStagger>
      </Container>
    </section>
  );
}
