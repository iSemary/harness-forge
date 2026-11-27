import * as React from "react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { CORE_PRINCIPLES } from "@/lib/constants/landing";

export function Principles() {
  return (
    <section id="principles" className="scroll-mt-20 py-16 sm:py-24">
      <Container>
        {/* Section Header */}
        <SectionHeader
          title="Architectural Principles"
          description="The core tenets that guide every runtime decision, SDK API, and data structure."
          className="mb-14 sm:mb-16"
        />

        {/* 7 Principles Compact Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {CORE_PRINCIPLES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="group flex flex-col items-center text-center rounded-2xl border border-border bg-card p-5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-glow-sm"
              >
                <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-colors group-hover:border-primary/50 group-hover:bg-primary/20">
                  <Icon className="size-5" />
                </div>
                <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
