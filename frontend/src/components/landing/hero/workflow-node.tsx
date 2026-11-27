"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkflowNodeData } from "./workflow-data";

const nodeCardVariants = cva(
  "relative flex items-center justify-center rounded-2xl border transition-all duration-300 backdrop-blur-md select-none before:pointer-events-none before:absolute before:inset-0 before:rounded-2xl before:border before:border-white/[0.08]",
  {
    variants: {
      type: {
        trigger:
          "size-[76px] bg-surface/95 border-border/90 shadow-xl shadow-black/40 hover:border-primary hover:shadow-glow-sm hover:-translate-y-0.5",
        action:
          "size-[76px] bg-surface/95 border-border/90 shadow-xl shadow-black/40 hover:border-primary hover:shadow-glow-sm hover:-translate-y-0.5",
        agent:
          "w-[170px] h-[78px] px-3.5 bg-surface/95 border-border/90 shadow-xl shadow-black/40 hover:border-primary hover:shadow-glow hover:-translate-y-0.5",
        router:
          "size-[76px] bg-surface/95 border-border/90 shadow-xl shadow-black/40 hover:border-primary hover:shadow-glow-sm hover:-translate-y-0.5",
        add:
          "size-[56px] bg-primary/10 border-2 border-dashed border-primary/40 text-primary hover:border-primary hover:bg-primary/20 hover:shadow-glow-sm hover:-translate-y-0.5",
      },
    },
    defaultVariants: {
      type: "action",
    },
  }
);

interface WorkflowNodeProps extends VariantProps<typeof nodeCardVariants> {
  node: WorkflowNodeData;
  isActive: boolean;
  shouldReduceMotion: boolean;
  entranceDelay: number;
}

export function WorkflowNode({
  node,
  isActive,
  shouldReduceMotion,
  entranceDelay,
}: WorkflowNodeProps) {
  const Icon = node.icon;
  const isAgent = node.type === "agent";
  const isAdd = node.type === "add";

  // Desynchronized idle float per node
  const idleY = shouldReduceMotion ? [0, 0] : [-2, 2, -2];
  const floatDuration = 4.5 + (node.order % 3) * 0.8;
  const floatDelay = (node.order * 0.4) % 2;

  return (
    <motion.div
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${node.width}px`,
        height: `${node.height}px`,
      }}
      initial={
        shouldReduceMotion
          ? { opacity: 1, scale: 1 }
          : { opacity: 0, scale: 0.88, y: 15 }
      }
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
      }}
      transition={{
        duration: 0.5,
        delay: shouldReduceMotion ? 0 : entranceDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group absolute cursor-pointer z-10"
    >
      {/* Node Idle Floating Motion Wrapper */}
      <motion.div
        animate={
          shouldReduceMotion
            ? {}
            : {
                y: idleY,
              }
        }
        transition={{
          duration: floatDuration,
          delay: floatDelay,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative h-full w-full"
      >
        {/* Main Node Card Body */}
        <div
          className={cn(
            nodeCardVariants({ type: node.type }),
            isActive &&
              "border-primary ring-2 ring-primary/60 ring-offset-2 ring-offset-background shadow-glow"
          )}
        >
          {/* Active Glowing Ring / Thinking Shimmer for Agent */}
          {isActive && isAgent && !shouldReduceMotion && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent animate-shimmer" />
            </div>
          )}

          {/* Port Dots: Input on Left */}
          {node.inputPort && (
            <span
              className={cn(
                "absolute -left-1.5 top-1/2 -translate-y-1/2 size-3 rounded-full border-2 border-background bg-primary/90 shadow-sm transition-colors group-hover:bg-accent",
                isActive && "bg-cyan-400 ring-2 ring-cyan-400/50"
              )}
            />
          )}

          {/* Port Dots: Output on Right */}
          {node.outputPorts &&
            node.outputPorts.map((_, idx) => {
              const topOffset =
                node.outputPorts!.length > 1
                  ? idx === 0
                    ? "24px"
                    : "52px"
                  : "50%";
              return (
                <span
                  key={idx}
                  style={{ top: topOffset }}
                  className={cn(
                    "absolute -right-1.5 -translate-y-1/2 size-3 rounded-full border-2 border-background bg-primary/90 shadow-sm transition-colors group-hover:bg-accent",
                    isActive && "bg-cyan-400 ring-2 ring-cyan-400/50"
                  )}
                />
              );
            })}

          {/* Active Check Badge Flash (top-right of node) */}
          {isActive && !isAdd && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute -top-1.5 -right-1.5 z-20 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-black shadow-md ring-2 ring-background"
            >
              <Check className="size-2.5 stroke-[3]" />
            </motion.div>
          )}

          {/* Internal Content: Agent Node vs Standard Nodes */}
          {isAgent ? (
            <div className="flex w-full items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-glow-sm">
                <Icon className="size-4" />
              </div>
              <div className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-1">
                  <h4 className="truncate text-xs font-bold text-foreground">
                    {node.title || node.label}
                  </h4>
                  {isActive && (
                    <Sparkles className="size-3 text-cyan-400 animate-spin" />
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1 font-mono text-[9px] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="truncate">{isActive ? "Executing..." : node.subtitle}</span>
                </div>
              </div>
            </div>
          ) : (
            <Icon
              className={cn(
                "size-5 text-foreground transition-colors group-hover:text-primary",
                isActive && "text-primary"
              )}
            />
          )}
        </div>

        {/* Node Label Below (for non-Agent nodes) - at least 12-13px with high contrast */}
        {!isAgent && !isAdd && (
          <div className="mt-2 text-center w-full">
            <span
              className={cn(
                "block text-[12px] sm:text-[13px] font-semibold text-zinc-300 transition-colors group-hover:text-white whitespace-nowrap",
                isActive && "text-white font-bold"
              )}
            >
              {node.label}
            </span>
          </div>
        )}

        {/* "ADD A STEP" Tag: placed centered below '+' node so it is never clipped */}
        {isAdd && (
          <motion.div
            animate={shouldReduceMotion ? {} : { y: [-1.5, 1.5, -1.5] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-full mt-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary backdrop-blur-md shadow-glow-sm"
          >
            ADD A STEP
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}
