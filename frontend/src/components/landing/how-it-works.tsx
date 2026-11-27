"use client";

import * as React from "react";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { SpotlightCard } from "@/components/shared/spotlight-card";
import { AnimatedBeam } from "@/components/shared/animated-beam";
import { Typewriter } from "@/components/shared/typewriter";
import { CountUp } from "@/components/shared/count-up";
import { Reveal } from "@/components/shared/reveal";

export function HowItWorks() {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });
  const shouldReduceMotion = useReducedMotion();

  return (
    <section id="how-it-works" className="scroll-mt-24 py-20 sm:py-28">
      <Container size="wide">
        <Reveal>
          <SectionHeader
            badge="Three Seamless Steps"
            title="From Idea to Production Execution"
            description="Build, wire up, and deploy high-performance agent harnesses in minutes."
            className="mb-14 sm:mb-20"
          />
        </Reveal>

        {/* 3 Step Cards with Connecting Animated Beams */}
        <div ref={ref} className="relative">
          {/* Animated Connecting Beams (Horizontal on desktop, between cards) */}
          <div className="pointer-events-none absolute top-1/2 left-0 right-0 -translate-y-1/2 z-0 hidden lg:block px-24">
            <AnimatedBeam orientation="horizontal" duration={4} />
          </div>

          <div className="relative z-10 grid gap-8 md:grid-cols-3">
            {/* Step 01 */}
            <SpotlightCard className="flex flex-col justify-between p-8">
              <div>
                {/* Glowing Gradient Number */}
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent [text-shadow:0_0_25px_rgba(59,130,246,0.4)]">
                    01
                  </span>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] text-primary font-semibold">
                    Step 1 · Studio
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  Describe or design your agent
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Define system instructions, choose reasoning patterns, or assemble modular
                  agent graphs visually or with custom TypeScript & Python code.
                </p>
              </div>

              {/* Step 1 Interactive Mini UI: Animated Typewriter Prompt */}
              <div className="mt-8 rounded-xl border border-border/80 bg-surface-elevated/70 p-4 font-mono text-xs">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground pb-2 border-b border-border/50 mb-2">
                  <span className="flex items-center gap-1.5 text-primary font-semibold">
                    <Sparkles className="size-3" />
                    Agent Spec
                  </span>
                  <span>Temp: 0.2</span>
                </div>
                <div className="text-foreground text-[11px] leading-relaxed italic min-h-[48px]">
                  &ldquo;
                  <Typewriter
                    text="Autonomous research agent with PostgreSQL querying and automated daily briefing synthesis."
                    speed={25}
                    delay={300}
                  />
                  &rdquo;
                </div>
              </div>
            </SpotlightCard>

            {/* Step 02 */}
            <SpotlightCard className="flex flex-col justify-between p-8">
              <div>
                {/* Glowing Gradient Number */}
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent [text-shadow:0_0_25px_rgba(59,130,246,0.4)]">
                    02
                  </span>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] text-accent font-semibold">
                    Step 2 · Wiring
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  Connect tools, memory & model
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Equip your agent with custom API tools, vector-backed long-term memory, and
                  multi-provider LLM failover in a sandboxed runtime environment.
                </p>
              </div>

              {/* Step 2 Interactive Mini UI: Animated Toggling Chips & Live Count */}
              <div className="mt-8 rounded-xl border border-border/80 bg-surface-elevated/70 p-4 font-mono text-xs">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-border/70 bg-card p-2">
                    <span className="block text-[10px] text-muted-foreground">Tools</span>
                    <span className="block text-xs font-bold text-foreground">
                      <CountUp to={6} /> Active
                    </span>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-card p-2">
                    <span className="block text-[10px] text-muted-foreground">Memory</span>
                    <span className="block text-xs font-bold text-primary">pgvector</span>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-card p-2">
                    <span className="block text-[10px] text-muted-foreground">Failover</span>
                    <span className="block text-xs font-bold text-accent">Auto</span>
                  </div>
                </div>
              </div>
            </SpotlightCard>

            {/* Step 03 */}
            <SpotlightCard className="flex flex-col justify-between p-8">
              <div>
                {/* Glowing Gradient Number */}
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent [text-shadow:0_0_25px_rgba(59,130,246,0.4)]">
                    03
                  </span>
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] text-emerald-400 font-semibold">
                    Step 3 · Deploy
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  Deploy, monitor & improve
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Ship with one-click Docker or Kubernetes deployment. Track execution traces,
                  token costs, and latency in real time with automated evals.
                </p>
              </div>

              {/* Step 3 Interactive Mini UI: Progress Bar & Popping Check Icon */}
              <div className="mt-8 rounded-xl border border-border/80 bg-surface-elevated/70 p-4 font-mono text-xs">
                <div className="flex items-center justify-between pb-2">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-400 text-xs">
                    <CheckCircle2 className="size-3.5" />
                    100% Executed
                  </span>
                  <span className="text-muted-foreground text-[10px]">
                    Latency: <CountUp to={284} suffix="ms" />
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/80">
                  <motion.div
                    initial={shouldReduceMotion ? { width: "100%" } : { width: 0 }}
                    animate={isInView ? { width: "100%" } : {}}
                    transition={{ duration: 1.4, ease: "easeOut" }}
                    className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400"
                  />
                </div>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </Container>
    </section>
  );
}
