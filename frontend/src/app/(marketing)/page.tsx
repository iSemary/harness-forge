import React from "react";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { ShowcaseGrid } from "@/components/landing/showcase/showcase-grid";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { Audience } from "@/components/landing/audience";
import { Principles } from "@/components/landing/principles";
import { CTA } from "@/components/landing/cta";
import { Footer } from "@/components/landing/footer";

export default function MarketingPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <Hero />
        <ShowcaseGrid />
        <HowItWorks />
        <Features />
        <Audience />
        <Principles />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
