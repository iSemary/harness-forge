import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GradientText } from "@/components/shared/gradient-text";
import { HERO_BADGES } from "@/lib/constants/landing";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-12 pb-8 sm:pt-20 sm:pb-12 lg:pt-24 lg:pb-14">
      {/* Background Dot Grid with Radial Mask */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_center,white_20%,transparent_75%)] opacity-70 dark:opacity-85"
        aria-hidden="true"
      />

      {/* Ambient Blue Radial Glow Behind Headline */}
      <div
        className="pointer-events-none absolute inset-x-0 top-12 -z-10 flex justify-center"
        aria-hidden="true"
      >
        <div className="h-72 w-[550px] rounded-full bg-primary/20 blur-[100px] dark:bg-primary/25" />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center text-center">
          {/* Main Headline: Two Lines, Huge Bold, Tight Letter Spacing */}
          <h1 className="text-5xl font-extrabold tracking-tight text-balance sm:text-6xl md:text-7xl lg:text-8xl leading-[1.05]">
            <span className="block text-foreground">From an idea to a</span>
            <span className="mt-1 block">
              <GradientText glow>production-ready AI agent.</GradientText>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-6 max-w-2xl text-base text-balance text-muted-foreground sm:text-lg md:text-xl leading-relaxed">
            HarnessForge is the open-source platform to build, customize, deploy, and manage
            autonomous AI agents and harness infrastructure — all in one place.
          </p>

          {/* Dual CTAs */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Button
              size="lg"
              asChild
              className="h-12 cursor-pointer px-8 text-base font-semibold shadow-glow hover:shadow-glow-lg transition-all duration-200"
            >
              <a href="http://demo.harness-forge.test">
                Start building
                <ArrowRight className="ml-2 size-4.5" />
              </a>
            </Button>

            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-12 cursor-pointer px-8 text-base font-medium"
            >
              <a href="#how-it-works">How it works</a>
            </Button>
          </div>

          {/* Under-Hero Section: Title, Description, and 3 Pill Badges */}
          <div className="mt-16 sm:mt-20 max-w-3xl">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Engineered for builders. Built for production.
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              HarnessForge strips away boilerplate so you can focus purely on agent logic,
              multi-model harnesses, and predictable execution.
            </p>

            {/* Row of 3 Pill Badges */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {HERO_BADGES.map((badge, idx) => {
                const Icon = badge.icon;
                return (
                  <Badge
                    key={idx}
                    variant="pill"
                    className="flex items-center gap-2 py-2 px-4 text-xs sm:text-sm"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span>{badge.label}</span>
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
