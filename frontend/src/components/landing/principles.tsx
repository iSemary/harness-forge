"use client";

import * as React from "react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { SpotlightCard } from "@/components/shared/spotlight-card";
import { CORE_PRINCIPLES } from "@/lib/constants/landing";
import { Reveal, RevealStagger, RevealItem } from "@/components/shared/reveal";

export function Principles() {
  const row1 = CORE_PRINCIPLES.slice(0, 4);
  const row2 = CORE_PRINCIPLES.slice(4, 7);

  return (
    <section id="principles" className="scroll-mt-24 py-20 sm:py-28">
      <Container size="wide">
        <Reveal>
          <SectionHeader
            badge="Engineering Manifesto"
            title="Architectural Principles"
            description="The core tenets that guide every runtime decision, SDK API, and data structure."
            className="mb-14 sm:mb-20"
          />
        </Reveal>

        {/* 4 + 3 Centered Grid Layout */}
        <RevealStagger className="space-y-6">
          {/* Row 1: 4 Cards */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {row1.map((item, idx) => {
              const Icon = item.icon;
              return (
                <RevealItem key={idx}>
                  <SpotlightCard className="flex h-full flex-col justify-between p-6 text-center group">
                    {/* Thin animated gradient line on top */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-primary/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                    <div className="flex flex-col items-center">
                      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary transition-all duration-300 group-hover:scale-115 group-hover:rotate-6 group-hover:shadow-glow-sm">
                        <Icon className="size-6" />
                      </div>
                      <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </SpotlightCard>
                </RevealItem>
              );
            })}
          </div>

          {/* Row 2: 3 Cards Centered on Desktop */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 max-w-4xl mx-auto">
            {row2.map((item, idx) => {
              const Icon = item.icon;
              return (
                <RevealItem key={idx}>
                  <SpotlightCard className="flex h-full flex-col justify-between p-6 text-center group">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-accent/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                    <div className="flex flex-col items-center">
                      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary transition-all duration-300 group-hover:scale-115 group-hover:-rotate-6 group-hover:shadow-glow-sm">
                        <Icon className="size-6" />
                      </div>
                      <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </SpotlightCard>
                </RevealItem>
              );
            })}
          </div>
        </RevealStagger>
      </Container>
    </section>
  );
}
