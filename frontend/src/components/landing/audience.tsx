"use client";

import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { SpotlightCard } from "@/components/shared/spotlight-card";
import { TARGET_AUDIENCES } from "@/lib/constants/landing";
import { Reveal } from "@/components/shared/reveal";
import { Check, ArrowRight } from "lucide-react";

export function Audience() {
  const shouldReduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [autoPlay, setAutoPlay] = React.useState(true);

  // Auto-advance every 6s unless user interacts or hovers
  React.useEffect(() => {
    if (shouldReduceMotion || !autoPlay || isPaused) return;

    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TARGET_AUDIENCES.length);
    }, 6000);

    return () => clearInterval(interval);
  }, [autoPlay, isPaused, shouldReduceMotion]);

  const handleSelect = (idx: number) => {
    setActiveIndex(idx);
    setAutoPlay(false); // Stop auto-advance once user manually selects
  };

  const current = TARGET_AUDIENCES[activeIndex];
  const CurrentIcon = current.icon;

  return (
    <section id="audience" className="scroll-mt-24 py-20 sm:py-28">
      <Container size="wide">
        <Reveal>
          <SectionHeader
            badge="For Every Builder"
            title="Engineered for Your Entire Team"
            description="Whether you are an independent creator or an enterprise engineering team, HarnessForge adapts to how you ship."
            className="mb-14 sm:mb-20"
          />
        </Reveal>

        {/* Interactive Tabbed Layout (Vertical on desktop, horizontal on mobile) */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10"
        >
          {/* Left: Tab List (5 cols on lg) */}
          <div className="flex overflow-x-auto pb-2 lg:pb-0 lg:flex-col lg:col-span-5 gap-2.5">
            {TARGET_AUDIENCES.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeIndex === idx;

              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(idx)}
                  className={`group relative flex items-center justify-between rounded-xl p-4 text-left transition-all shrink-0 lg:shrink cursor-pointer border ${
                    isActive
                      ? "border-primary/50 bg-surface-elevated/90 shadow-glow-sm"
                      : "border-border/60 bg-card/60 hover:border-border hover:bg-surface-elevated/50"
                  }`}
                  type="button"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex size-9 items-center justify-center rounded-lg border transition-colors ${
                        isActive
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-surface-elevated text-muted-foreground group-hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-4.5" />
                    </div>
                    <div>
                      <h4
                        className={`text-sm font-bold transition-colors ${
                          isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                        }`}
                      >
                        {item.role}
                      </h4>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {item.highlight}
                      </p>
                    </div>
                  </div>

                  {/* Active Indicator & Progress Bar */}
                  {isActive && (
                    <motion.div
                      layoutId="audience-indicator"
                      className="absolute inset-y-0 left-0 w-1 rounded-l-xl bg-primary"
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Large Detail Panel (7 cols on lg) */}
          <div className="lg:col-span-7">
            <SpotlightCard className="h-full min-h-[420px] p-8 flex flex-col justify-between">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -15 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 text-primary shadow-glow-sm">
                      <CurrentIcon className="size-7" />
                    </div>
                    <span className="rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-mono font-semibold text-primary">
                      {current.highlight}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {current.title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                      {current.description}
                    </p>
                  </div>

                  {/* Small Visual Representation / Capabilities */}
                  <div className="rounded-xl border border-border/80 bg-surface-elevated/70 p-4 font-mono text-xs">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2 font-semibold">
                      Key Capabilities & Deliverables
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-foreground text-[11px]">
                      <div className="flex items-center gap-2">
                        <Check className="size-3.5 text-primary" />
                        <span>Instant local testing environment</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="size-3.5 text-primary" />
                        <span>Pre-configured multi-tenant RBAC</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="size-3.5 text-primary" />
                        <span>Zero data retention leakage</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="size-3.5 text-primary" />
                        <span>Live telemetry & cost alerts</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Bottom CTA to Demo */}
              <div className="mt-8 border-t border-border/60 pt-4 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Ready to deploy in your stack?
                </span>
                <a
                  href="http://demo.harness-forge.test"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-accent transition-colors"
                >
                  Launch workspace demo
                  <ArrowRight className="size-3.5" />
                </a>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </Container>
    </section>
  );
}
