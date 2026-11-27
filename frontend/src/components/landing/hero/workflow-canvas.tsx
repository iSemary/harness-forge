"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import {
  Webhook,
  Bot,
  GitBranch,
  MessageSquare,
  Cpu,
  Brain,
  Wrench,
  FlaskConical,
} from "lucide-react";
import {
  STAGE_WIDTH,
  STAGE_HEIGHT,
  WORKFLOW_NODES,
  WORKFLOW_EDGES,
  type WorkflowNodeData,
  type WorkflowEdgeData,
} from "./workflow-data";
import { WorkflowNode } from "./workflow-node";
import { WorkflowEdge } from "./workflow-edge";
import { AgentHandles } from "./agent-handles";
import { useInView } from "./use-in-view";
import { useReducedMotion } from "./use-reduced-motion";

export function WorkflowCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef);
  const shouldReduceMotion = useReducedMotion();

  // Unified stage scaling via ResizeObserver
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          // Scale stage locked to container width
          const newScale = Math.min(Math.max(width / STAGE_WIDTH, 0.68), 1.15);
          setScale(newScale);
        }
      }
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Execution loop phases: 0 to 7
  const [phase, setPhase] = useState<number>(0);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(true);

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(document.visibilityState !== "hidden");
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (shouldReduceMotion || !isInView || !isTabVisible) {
      return;
    }

    const phaseDurations = [
      900,  // Phase 0: Trigger -> Prepare
      900,  // Phase 1: Prepare -> Agent
      1400, // Phase 2: Agent Execution & Thinking
      1100, // Phase 3: Bridge crossing
      600,  // Phase 4: Router evaluation
      900,  // Phase 5: Branches travel
      900,  // Phase 6: Notify & Reply active
      1200, // Phase 7: Idle pause before next cycle
    ];

    const timer = setTimeout(() => {
      setPhase((prev) => (prev + 1) % 8);
    }, phaseDurations[phase]);

    return () => clearTimeout(timer);
  }, [phase, isInView, isTabVisible, shouldReduceMotion]);

  // Active state derivations
  const isNodeActive = (nodeId: string): boolean => {
    if (shouldReduceMotion) return false;
    switch (nodeId) {
      case "trigger":
        return phase === 0;
      case "prepare":
        return phase === 1;
      case "agent":
        return phase === 2;
      case "router":
        return phase === 4;
      case "notify":
      case "reply":
        return phase === 6;
      default:
        return false;
    }
  };

  const isEdgeDotActive = (edgeId: string): boolean => {
    if (shouldReduceMotion) return false;
    switch (edgeId) {
      case "edge-1":
        return phase === 0;
      case "edge-2":
        return phase === 1;
      case "edge-3":
        return phase === 3;
      case "edge-4":
      case "edge-5":
        return phase === 5;
      case "edge-6":
        return phase === 6;
      default:
        return false;
    }
  };

  const getNodeEntranceDelay = (node: WorkflowNodeData): number => {
    if (node.cluster === "left") {
      return 0.15 + node.order * 0.2;
    }
    return 0.85 + (node.order - 3) * 0.2;
  };

  const getEdgeEntranceDelay = (edge: WorkflowEdgeData): number => {
    if (edge.order <= 1) {
      return 0.3 + edge.order * 0.25;
    }
    if (edge.isCenterBridge) {
      return 0.75;
    }
    return 1.05 + (edge.order - 3) * 0.2;
  };

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 bottom-0 z-0 flex justify-center overflow-hidden select-none"
    >
      {/* ============================================================== */}
      {/* DESKTOP & LAPTOP: Unified Locked 1440x640 Stage (>= 1024px)   */}
      {/* ============================================================== */}
      <div
        className="hidden lg:block relative pointer-events-none"
        style={{
          width: `${STAGE_WIDTH}px`,
          height: `${STAGE_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top center",
          marginTop: "40px",
        }}
      >
        {/* Layer 1: SVG Vector Curves & Masks (pixel space) */}
        <svg
          width={STAGE_WIDTH}
          height={STAGE_HEIGHT}
          viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
          className="absolute inset-0 pointer-events-none overflow-visible"
        >
          <defs>
            {/* Center Gradient Mask: Fades out only the Agent -> Router bridge behind headline */}
            <linearGradient id="center-fade-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="white" />
              <stop offset="23.8%" stopColor="white" />
              <stop offset="28.0%" stopColor="black" />
              <stop offset="72.0%" stopColor="black" />
              <stop offset="76.0%" stopColor="white" />
              <stop offset="100%" stopColor="white" />
            </linearGradient>

            <mask id="center-fade-mask">
              <rect x="0" y="0" width={STAGE_WIDTH} height={STAGE_HEIGHT} fill="url(#center-fade-grad)" />
            </mask>

            {/* Glowing filter for traveling data particles */}
            <filter id="edge-glow-filter" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Render all workflow edges as solid continuous curves */}
          {WORKFLOW_EDGES.map((edge) => (
            <WorkflowEdge
              key={edge.id}
              edge={edge}
              isDotActive={isEdgeDotActive(edge.id)}
              shouldReduceMotion={shouldReduceMotion}
              entranceDelay={getEdgeEntranceDelay(edge)}
            />
          ))}
        </svg>

        {/* Layer 2: Interactive HTML Node Cards & Sub-handles */}
        <div className="absolute inset-0 pointer-events-none">
          {WORKFLOW_NODES.map((node) => (
            <div key={node.id} className="pointer-events-auto">
              <WorkflowNode
                node={node}
                isActive={isNodeActive(node.id)}
                shouldReduceMotion={shouldReduceMotion}
                entranceDelay={getNodeEntranceDelay(node)}
              />
            </div>
          ))}

          {/* 4 Hanging Sub-handles for Agent Node */}
          <div className="pointer-events-auto">
            <AgentHandles
              isActive={phase === 2 && !shouldReduceMotion}
              shouldReduceMotion={shouldReduceMotion}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Compact Mobile Workflow Component (< 768px, placed neatly below CTAs)
export function MobileWorkflowPreview() {
  const shouldReduceMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 4);
    }, 2000);
    return () => clearInterval(interval);
  }, [shouldReduceMotion]);

  const steps = [
    { label: "Trigger", name: "Webhook", icon: Webhook },
    { label: "Agent", name: "Support Agent", icon: Bot },
    { label: "Router", name: "Decision", icon: GitBranch },
    { label: "Output", name: "Team Alert", icon: MessageSquare },
  ];

  return (
    <div className="lg:hidden mt-10 w-full max-w-sm mx-auto">
      <div className="rounded-2xl border border-border/80 bg-surface/90 p-3.5 backdrop-blur-md shadow-lg">
        <div className="mb-2.5 flex items-center justify-between border-b border-border/60 pb-2">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-[10px] font-semibold text-foreground">
              Live Workflow Stream
            </span>
          </div>
          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] text-primary">
            Active Loop
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 items-center">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isStepActive = activeStep === idx && !shouldReduceMotion;
            return (
              <div
                key={idx}
                className={`relative flex flex-col items-center rounded-xl border p-2 text-center transition-all ${
                  isStepActive
                    ? "border-primary bg-primary/10 shadow-glow-sm"
                    : "border-border/60 bg-surface-elevated/40"
                }`}
              >
                <Icon
                  className={`size-4 ${
                    isStepActive ? "text-primary" : "text-muted-foreground"
                  }`}
                />
                <span className="mt-1 text-[9px] font-semibold text-foreground truncate w-full">
                  {step.name}
                </span>
                {isStepActive && (
                  <span className="absolute -top-1 -right-1 size-2 rounded-full bg-cyan-400" />
                )}
              </div>
            );
          })}
        </div>

        {/* 4 Agent Harness Modules Pills */}
        <div className="mt-2.5 flex items-center justify-center gap-2 pt-2 border-t border-border/50 text-[9px] text-muted-foreground font-mono">
          <span className="flex items-center gap-1 text-primary">
            <Cpu className="size-2.5" /> Model
          </span>
          <span>•</span>
          <span className="flex items-center gap-1 text-cyan-400">
            <Brain className="size-2.5" /> Memory
          </span>
          <span>•</span>
          <span className="flex items-center gap-1 text-primary">
            <Wrench className="size-2.5" /> Tools
          </span>
          <span>•</span>
          <span className="flex items-center gap-1 text-accent">
            <FlaskConical className="size-2.5" /> Evals
          </span>
        </div>
      </div>
    </div>
  );
}
