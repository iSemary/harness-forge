import * as React from "react";
import { AgentFlowCard } from "./cards/agent-flow-card";
import { TraceLogCard } from "./cards/trace-log-card";
import { TokenCostCard } from "./cards/token-cost-card";
import { ToolListCard } from "./cards/tool-list-card";
import { MemoryPanelCard } from "./cards/memory-panel-card";
import { DeploymentStatusCard } from "./cards/deployment-status-card";

export function ShowcaseGrid() {
  return (
    <div className="relative w-full overflow-hidden py-10 sm:py-16">
      {/* Background Soft Glow behind the Showcase */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center"
        aria-hidden="true"
      >
        <div className="h-96 w-[700px] rounded-full bg-primary/10 blur-3xl dark:bg-primary/15" />
      </div>

      {/* Perspective Container */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative">
          {/* Tilted Grid Container */}
          <div className="transform-none lg:[transform:perspective(1200px)_rotateX(12deg)_rotateZ(-4deg)_translateY(-10px)] transition-transform duration-700 hover:[transform:perspective(1200px)_rotateX(6deg)_rotateZ(-2deg)]">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {/* Card 1: Agent Flow Canvas */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <AgentFlowCard />
              </div>

              {/* Card 2: Live Trace Log */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <TraceLogCard />
              </div>

              {/* Card 3: Token & Cost Metering */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <TokenCostCard />
              </div>

              {/* Card 4: Extensible Tool Registry */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <ToolListCard />
              </div>

              {/* Card 5: Hybrid Memory & RAG */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <MemoryPanelCard />
              </div>

              {/* Card 6: Runtime Cluster Deployment */}
              <div className="h-[250px] transition-transform duration-300 hover:-translate-y-1">
                <DeploymentStatusCard />
              </div>
            </div>
          </div>

          {/* Gradient Edge Masks (Fade top, bottom, and sides seamlessly) */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-background via-background/60 to-transparent sm:h-24"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background via-background/60 to-transparent sm:h-24"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent hidden lg:block"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent hidden lg:block"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
