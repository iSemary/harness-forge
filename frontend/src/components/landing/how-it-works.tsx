import * as React from "react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { HOW_IT_WORKS_STEPS } from "@/lib/constants/landing";
import { Sparkles, Cpu, Layers } from "lucide-react";

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
      <Container>
        {/* Section Header */}
        <SectionHeader
          title="How it works"
          description="From a spark of an idea to production-ready agent execution in three seamless steps."
          className="mb-14 sm:mb-16"
        />

        {/* 3 Step Cards Grid */}
        <div className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="relative flex flex-col justify-between rounded-2xl border border-border bg-card p-7 shadow-2xs backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-glow-sm"
            >
              <div>
                {/* Step Number with Blue/Cyan Gradient */}
                <div className="mb-4">
                  <span className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent [text-shadow:none] dark:[text-shadow:0_0_20px_rgba(59,130,246,0.35)]">
                    {item.step}
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  {item.title}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>

              {/* Mini UI Previews */}
              <div className="mt-8 border-t border-border/70 pt-5">
                {/* Step 1 Preview: Prompt & Model Configuration */}
                {item.previewType === "prompt" && (
                  <div className="rounded-xl border border-border/70 bg-surface-elevated/70 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1 text-primary font-medium">
                        <Sparkles className="size-3" />
                        Prompt Spec
                      </span>
                      <span className="font-mono">Temp: 0.2</span>
                    </div>
                    <p className="text-xs text-foreground italic leading-relaxed">
                      &ldquo;Autonomous research agent with PostgreSQL querying and automated daily briefing synthesis.&rdquo;
                    </p>
                  </div>
                )}

                {/* Step 2 Preview: Tools, Memory & Multi-Model Config */}
                {item.previewType === "metrics" && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-border/70 bg-surface-elevated/70 p-2">
                      <span className="block text-[10px] text-muted-foreground">Tools</span>
                      <span className="block text-xs font-semibold text-foreground">6 Active</span>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-surface-elevated/70 p-2">
                      <span className="block text-[10px] text-muted-foreground">Memory</span>
                      <span className="block text-xs font-semibold text-primary">pgvector</span>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-surface-elevated/70 p-2">
                      <span className="block text-[10px] text-muted-foreground">Failover</span>
                      <span className="block text-xs font-semibold text-accent">Auto</span>
                    </div>
                  </div>
                )}

                {/* Step 3 Preview: Live Execution Telemetry Bar */}
                {item.previewType === "status" && (
                  <div className="rounded-xl border border-border/70 bg-surface-elevated/70 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-400">100% Executed</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Time: 284ms
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-primary to-accent" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
