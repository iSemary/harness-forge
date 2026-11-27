import * as React from "react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { FeatureCard } from "@/components/shared/feature-card";
import { CORE_FEATURES } from "@/lib/constants/landing";

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-16 sm:py-24">
      <Container>
        {/* Section Header */}
        <SectionHeader
          title="Full Lifecycle AI Agent Infrastructure"
          description="Everything you need to design, configure, execute, deploy, monitor, and iterate production AI agents."
          className="mb-14 sm:mb-16"
        />

        {/* 6-Card Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature) => (
            <FeatureCard
              key={feature.id}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
              bullets={feature.bullets}
            />
          ))}
        </div>
      </Container>
    </section>
  );
}
