import React from "react";
import { ScrollProgress } from "@/components/shared/scroll-progress";
import { GlowBackground } from "@/components/shared/glow-background";
import { SectionDivider } from "@/components/shared/section-divider";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { MarqueeSection } from "@/components/landing/marquee-section";
import { ShowcaseGrid } from "@/components/landing/showcase/showcase-grid";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { Audience } from "@/components/landing/audience";
import { Principles } from "@/components/landing/principles";
import { CTA } from "@/components/landing/cta";
import { Footer } from "@/components/landing/footer";

export default function MarketingPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20 selection:text-primary">
      {/* Global Scroll Progress Bar */}
      <ScrollProgress />

      {/* Global Ambient Depth: Drifting Glow Blobs & Noise Texture */}
      <GlowBackground />

      {/* Navigation Header */}
      <Navbar />

      {/* Main Content Sections */}
      <main className="relative z-10 flex-1">
        <Hero />
        <MarqueeSection />
        <ShowcaseGrid />
        <SectionDivider />
        <HowItWorks />
        <SectionDivider />
        <Features />
        <SectionDivider />
        <Audience />
        <SectionDivider />
        <Principles />
        <CTA />
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
