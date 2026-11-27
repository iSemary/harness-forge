"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Container } from "@/components/shared/container";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";

const MotionLink = motion.create(Link);

export function CTA() {
  const shouldReduceMotion = useReducedMotion();
  const buttonRef = React.useRef<HTMLAnchorElement>(null);
  const [btnPos, setBtnPos] = React.useState({ x: 0, y: 0 });

  const handleBtnMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (shouldReduceMotion || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const x = (e.clientX - (rect.left + rect.width / 2)) * 0.25;
    const y = (e.clientY - (rect.top + rect.height / 2)) * 0.25;
    setBtnPos({ x, y });
  };

  const handleBtnMouseLeave = () => {
    setBtnPos({ x: 0, y: 0 });
  };

  return (
    <section className="py-20 sm:py-32">
      <Container size="wide">
        <Reveal>
          {/* Card with Rotating Border Beam Frame */}
          <div className="relative mx-auto max-w-5xl rounded-3xl p-[1px] overflow-hidden">
            {/* Rotating Conic-Gradient Border Beam */}
            {!shouldReduceMotion && (
              <div
                className="absolute inset-[-100%] animate-[spin_8s_linear_infinite] bg-[conic-gradient(from_0deg_at_50%_50%,transparent_0%,#3B82F6_50%,#22D3EE_75%,transparent_100%)] opacity-70"
                aria-hidden="true"
              />
            )}

            {/* Inner Card Surface */}
            <div className="relative overflow-hidden rounded-[23px] border border-border/80 bg-card p-10 text-center shadow-2xl sm:p-16 lg:p-20">
              {/* Animated Aurora Background Blobs */}
              <div
                className="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-primary/25 blur-[120px] dark:bg-primary/35 animate-drift-1"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-32 -right-32 size-96 rounded-full bg-accent/20 blur-[130px] dark:bg-accent/30 animate-drift-2"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-72 rounded-full bg-primary-600/15 blur-[100px]"
                aria-hidden="true"
              />

              <div className="relative z-10 mx-auto max-w-3xl">
                {/* Pill */}
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary shadow-glow-sm">
                  <Sparkles className="size-3.5" />
                  <span>Production-Ready in Minutes</span>
                </div>

                {/* Headline with shimmering gradient words */}
                <h2 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl leading-tight">
                  Your next autonomous AI agent{" "}
                  <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient-shift dark:[text-shadow:0_0_35px_rgba(59,130,246,0.35)]">
                    starts here.
                  </span>
                </h2>

                {/* Subtitle */}
                <p className="mt-6 text-lg text-muted-foreground sm:text-xl leading-relaxed max-w-2xl mx-auto">
                  Build, customize, and orchestrate autonomous AI agents with full observability
                  and enterprise-grade row-level isolation.
                </p>

                {/* Primary CTA with Magnetic Hover */}
                <div className="mt-10 flex justify-center">
                  <MotionLink
                    ref={buttonRef}
                    href="/register"
                    onMouseMove={handleBtnMouseMove}
                    onMouseLeave={handleBtnMouseLeave}
                    animate={{ x: btnPos.x, y: btnPos.y }}
                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                    className="group relative inline-flex h-14 items-center justify-center overflow-hidden rounded-xl bg-primary px-10 text-base font-bold text-white shadow-glow hover:shadow-glow-lg transition-all duration-300"
                  >
                    {/* Light shine sweep overlay */}
                    <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                    <span>Start building for free</span>
                    <ArrowRight className="ml-2.5 size-5 transition-transform duration-200 group-hover:translate-x-1" />
                  </MotionLink>
                </div>

                {/* Small Muted Trust Line */}
                <p className="mt-8 text-xs text-muted-foreground font-mono">
                  Apache 2.0 Open Source · Self-Hostable Anywhere · Zero Vendor Lock-in · Full RBAC
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
