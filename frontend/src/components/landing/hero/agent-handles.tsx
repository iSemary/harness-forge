"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { AGENT_SUB_HANDLES, type SubHandleData } from "./workflow-data";

interface AgentHandlesProps {
  isActive: boolean;
  shouldReduceMotion: boolean;
}

export function AgentHandles({ isActive, shouldReduceMotion }: AgentHandlesProps) {
  const agentBottomY = 333; // bottom edge of agent node

  return (
    <>
      {AGENT_SUB_HANDLES.map((handle, index) => {
        const Icon = handle.icon;
        const stemHeight = handle.y - agentBottomY;

        return (
          <div
            key={handle.id}
            style={{
              left: `${handle.x}px`,
              top: `${handle.y}px`,
            }}
            className="group/handle absolute -translate-x-1/2 -translate-y-1/2 z-20"
          >
            {/* Hanging vertical connector stem from agent bottom to handle */}
            <div
              className="absolute bottom-full left-1/2 -translate-x-1/2 w-[1.5px] bg-primary/40 group-hover/handle:bg-primary transition-colors pointer-events-none"
              style={{ height: `${stemHeight - 12}px` }}
            >
              {/* Connection dot at agent bottom */}
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 size-1.5 rounded-full bg-primary/70" />
            </div>

            {/* Handle Button */}
            <motion.button
              type="button"
              aria-label={handle.label}
              initial={shouldReduceMotion ? { scale: 1, opacity: 1 } : { scale: 0.8, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                boxShadow: isActive
                  ? "0 0 14px rgba(59,130,246,0.6)"
                  : "0 2px 6px rgba(0,0,0,0.3)",
              }}
              transition={{
                duration: 0.4,
                delay: shouldReduceMotion ? 0 : 0.6 + index * 0.1,
              }}
              className="relative flex size-7 items-center justify-center rounded-full border border-border/90 bg-surface/95 text-zinc-300 backdrop-blur-md transition-all duration-200 hover:scale-110 hover:border-primary hover:bg-primary/15 hover:text-white active:scale-95 shadow-md"
            >
              {/* Ambient Active Pulse Ring */}
              {isActive && !shouldReduceMotion && (
                <span
                  className="absolute inset-0 rounded-full border border-primary animate-ping opacity-40"
                  style={{ animationDelay: `${index * 150}ms` }}
                />
              )}

              <Icon className="size-3.5" />

              {/* Mini '+' badge on top-right of handle */}
              <span className="absolute -top-1 -right-1 flex size-3 items-center justify-center rounded-full bg-primary text-[8px] font-bold text-white shadow-sm ring-1 ring-background">
                <Plus className="size-2 stroke-[3]" />
              </span>
            </motion.button>

            {/* Sub-handle Label - at least 11px with clear contrast */}
            <span className="mt-1 block text-center font-mono text-[11px] font-medium text-zinc-300 group-hover/handle:text-primary transition-colors whitespace-nowrap">
              {handle.label}
            </span>

            {/* Interactive Tooltip on Hover */}
            <div
              role="tooltip"
              className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 opacity-0 group-hover/handle:opacity-100 transition-opacity duration-200 z-30"
            >
              <div className="rounded-md border border-border bg-surface-elevated/95 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-xl backdrop-blur-md whitespace-nowrap">
                {handle.tooltip}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
