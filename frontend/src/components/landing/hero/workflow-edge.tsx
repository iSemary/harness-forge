"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "motion/react";
import { getBezierPath, type WorkflowEdgeData } from "./workflow-data";

interface WorkflowEdgeProps {
  edge: WorkflowEdgeData;
  isDotActive: boolean;
  shouldReduceMotion: boolean;
  entranceDelay: number;
}

export function WorkflowEdge({
  edge,
  isDotActive,
  shouldReduceMotion,
  entranceDelay,
}: WorkflowEdgeProps) {
  const [isDrawn, setIsDrawn] = useState(shouldReduceMotion);
  const pathD = getBezierPath(edge.from, edge.to);

  return (
    <g
      id={edge.id}
      mask={edge.isCenterBridge ? "url(#center-fade-mask)" : undefined}
      className="pointer-events-none"
    >
      {/* Solid, Continuous Base Edge Curve */}
      {isDrawn ? (
        <path
          d={pathD}
          fill="none"
          stroke="#60A5FA"
          strokeOpacity="0.65"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        <motion.path
          d={pathD}
          fill="none"
          stroke="#60A5FA"
          strokeOpacity="0.65"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 0.75,
            delay: entranceDelay,
            ease: [0.22, 1, 0.36, 1],
          }}
          onAnimationComplete={() => setIsDrawn(true)}
        />
      )}

      {/* Traveling Data-Flow Particle when Active */}
      {isDotActive && !shouldReduceMotion && (
        <g key={`particle-${edge.id}`}>
          {/* Cyan Glow Halo */}
          <circle r="4.5" fill="#22D3EE" filter="url(#edge-glow-filter)" opacity="0.95">
            <animateMotion
              dur="0.85s"
              repeatCount="1"
              path={pathD}
              fill="freeze"
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.4 0 0.2 1"
            />
          </circle>

          {/* White Core Particle */}
          <circle r="2" fill="#FFFFFF">
            <animateMotion
              dur="0.85s"
              repeatCount="1"
              path={pathD}
              fill="freeze"
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.4 0 0.2 1"
            />
          </circle>
        </g>
      )}
    </g>
  );
}
