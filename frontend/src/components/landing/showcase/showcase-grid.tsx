"use client";

import * as React from "react";
import { TraceLogCard } from "./cards/trace-log-card";
import { TokenCostCard } from "./cards/token-cost-card";
import { ToolListCard } from "./cards/tool-list-card";
import { MemoryPanelCard } from "./cards/memory-panel-card";
import { DeploymentStatusCard } from "./cards/deployment-status-card";
import { SpotlightCard } from "@/components/shared/spotlight-card";
import { SectionHeader } from "@/components/shared/section-header";
import { Reveal, RevealStagger, RevealItem } from "@/components/shared/reveal";

export function ShowcaseGrid() {
  return (
    <section className="relative w-full py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeader
            badge="Telemetry & Telemetry Surface"
            title="Production Observability & Live Runtime"
            description="Inspect real-time execution loops, streaming traces, token metering, and distributed harnesses."
            className="mb-14 sm:mb-16"
          />
        </Reveal>

        {/* Full-Width Bento Grid (Flat, Readable, Alive) */}
        <RevealStagger className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Bento Item 1: Live Trace Stream (Spans 2 columns on lg) */}
          <RevealItem className="lg:col-span-2">
            <SpotlightCard className="h-full min-h-[310px] p-6">
              <TraceLogCard />
            </SpotlightCard>
          </RevealItem>

          {/* Bento Item 2: Token & Cost Metering */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="h-full min-h-[310px] p-6">
              <TokenCostCard />
            </SpotlightCard>
          </RevealItem>

          {/* Bento Item 3: Hybrid Memory & RAG */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="h-full min-h-[290px] p-6">
              <MemoryPanelCard />
            </SpotlightCard>
          </RevealItem>

          {/* Bento Item 4: Extensible Tool Registry */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="h-full min-h-[290px] p-6">
              <ToolListCard />
            </SpotlightCard>
          </RevealItem>

          {/* Bento Item 5: Runtime Cluster */}
          <RevealItem className="lg:col-span-1">
            <SpotlightCard className="h-full min-h-[290px] p-6">
              <DeploymentStatusCard />
            </SpotlightCard>
          </RevealItem>
        </RevealStagger>
      </div>
    </section>
  );
}
