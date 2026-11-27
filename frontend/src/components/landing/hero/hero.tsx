"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { WorkflowCanvas, MobileWorkflowPreview } from "./workflow-canvas";

export function Hero() {
  const shouldReduceMotion = useReducedMotion();

  // Words for the staggered headline animation
  const line1Words = ["From", "an", "idea", "to", "a"];
  const line2Words = ["production-ready", "AI", "agent."];

  return (
    <section className="relative overflow-hidden pt-20 pb-16 sm:pt-28 sm:pb-24 lg:pt-36 lg:pb-32">
      {/* Background Dot Grid with Radial Mask */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_center,white_25%,transparent_75%)] opacity-80"
        aria-hidden="true"
      />

      {/* Static Ambient Blue Glow Behind Center Headline (No Mouse Follow) */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/4 -z-10 flex justify-center"
        aria-hidden="true"
      >
        <div className="h-72 w-[550px] rounded-full bg-primary/20 blur-[110px] dark:bg-primary/25" />
      </div>

      {/* Flanking Animated Workflow Nodes & Bezier Edges Layer */}
      <WorkflowCanvas />

      {/* Centered Main Hero Text Column */}
      <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center text-center">
          {/* Main Headline: 2 lines on desktop, clean size text-4xl sm:text-5xl lg:text-5xl xl:text-[3.25rem] 2xl:text-6xl */}
          <h1 className="text-4xl font-extrabold tracking-tight text-balance sm:text-5xl lg:text-5xl xl:text-[3.25rem] 2xl:text-6xl leading-[1.12]">
            {/* Line 1: No overflow-hidden */}
            <span className="block text-foreground">
              {line1Words.map((word, idx) => (
                <motion.span
                  key={idx}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 22, filter: "blur(6px)" }
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    duration: 0.55,
                    delay: idx * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="inline-block mr-2 sm:mr-3.5"
                >
                  {word}
                </motion.span>
              ))}
            </span>

            {/* Line 2: Staggered ease-in entrance matching Line 1, solid blue color */}
            <span className="mt-1 block">
              {line2Words.map((word, idx) => (
                <motion.span
                  key={idx}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 22, filter: "blur(6px)" }
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    duration: 0.55,
                    delay: (line1Words.length + idx) * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="inline-block pb-[0.14em] mr-2 sm:mr-3.5 text-primary"
                >
                  {word}
                </motion.span>
              ))}
            </span>
          </h1>

          {/* Subtitle: Clean size text-base md:text-lg, max 2 lines on desktop */}
          <motion.p
            initial={shouldReduceMotion ? {} : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.55 }}
            className="mt-6 max-w-lg lg:max-w-xl text-base text-balance text-muted-foreground sm:text-lg leading-relaxed"
          >
            HarnessForge is the open-source platform to build, customize, deploy, and manage
            autonomous AI agents and harness infrastructure - all in one place.
          </motion.p>

          {/* Dual CTAs with shine sweep */}
          <motion.div
            initial={shouldReduceMotion ? {} : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.7 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-4"
          >
            <Button
              size="lg"
              asChild
              className="group relative h-12 cursor-pointer overflow-hidden px-7 text-sm font-semibold shadow-glow hover:shadow-glow-lg transition-all duration-300"
            >
              <Link href="/register">
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                <span>Start building</span>
                <ArrowRight className="ml-2 size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </Button>

            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-12 cursor-pointer px-7 text-sm font-medium border-border/80 hover:border-primary/60 hover:bg-surface-elevated transition-all"
            >
              <a href="#how-it-works">How it works</a>
            </Button>
          </motion.div>

          {/* Mobile-only compact workflow preview placed cleanly below CTAs */}
          <MobileWorkflowPreview />
        </div>
      </div>
    </section>
  );
}
