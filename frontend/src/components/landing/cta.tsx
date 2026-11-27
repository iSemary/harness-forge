import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Button } from "@/components/ui/button";
import { GradientText } from "@/components/shared/gradient-text";

export function CTA() {
  return (
    <section className="py-16 sm:py-24">
      <Container size="narrow">
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-8 text-center shadow-xl sm:p-14 lg:p-16">
          {/* Ambient Blue & Cyan Radial Glows in the corners */}
          <div
            className="pointer-events-none absolute -top-20 -left-20 h-72 w-72 rounded-full bg-primary/25 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-20 -right-20 h-80 w-80 rounded-full bg-accent/20 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            {/* Headline with gradient word */}
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl md:text-5xl leading-tight">
              Your next AI agent <GradientText glow>starts here.</GradientText>
            </h2>

            {/* Subtitle */}
            <p className="mt-4 text-base text-muted-foreground sm:text-lg leading-relaxed">
              Build, customize, and orchestrate autonomous AI agents with full observability
              and enterprise-grade isolation.
            </p>

            {/* Primary Action Button */}
            <div className="mt-8 flex justify-center">
              <Button
                size="lg"
                asChild
                className="h-12 cursor-pointer px-8 text-base font-semibold shadow-glow hover:shadow-glow-lg transition-all duration-200"
              >
                <a href="http://demo.harness-forge.test">
                  Start building now
                  <ArrowRight className="ml-2 size-4.5" />
                </a>
              </Button>
            </div>

            {/* Small Muted Trust Line */}
            <p className="mt-6 text-xs text-muted-foreground font-mono">
              Open source · Self-hostable · No vendor lock-in · Full RBAC isolation
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
