import * as React from "react";
import { Container } from "@/components/shared/container";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { TARGET_AUDIENCES } from "@/lib/constants/landing";

export function Audience() {
  return (
    <section id="audience" className="scroll-mt-20 py-16 sm:py-24">
      <Container>
        {/* Section Header */}
        <SectionHeader
          title="Engineered for your entire team"
          description="Whether you are an independent creator or an enterprise engineering org, HarnessForge adapts to how you build."
          className="mb-14 sm:mb-16"
        />

        {/* 5 Audience Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TARGET_AUDIENCES.map((item, index) => {
            const Icon = item.icon;
            // The 5th item can span across 2 columns on lg if needed or sit cleanly
            const isWide = index === 3 || index === 4;
            return (
              <div
                key={item.id}
                className={`group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-glow-sm ${
                  index === 4 ? "md:col-span-2 lg:col-span-1" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary group-hover:border-primary/50 group-hover:bg-primary/20 transition-colors">
                      <Icon className="size-5" />
                    </div>
                    <Badge variant="pill" className="text-[11px] font-medium">
                      {item.role}
                    </Badge>
                  </div>

                  <h3 className="text-lg font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-border/60 pt-4">
                  <span className="font-mono text-xs text-primary/90 font-medium">
                    {item.highlight}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
