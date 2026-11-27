"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";

export function GlowBackground() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Drifting Ambient Glow Blob 1 (Electric Blue) */}
      <div
        className={`absolute -top-32 left-1/4 h-[550px] w-[550px] rounded-full bg-primary/15 blur-[130px] dark:bg-primary/20 ${
          shouldReduceMotion ? "" : "animate-drift-1"
        }`}
      />

      {/* Drifting Ambient Glow Blob 2 (Cyan Accent) */}
      <div
        className={`absolute top-1/3 -right-32 h-[600px] w-[600px] rounded-full bg-accent/12 blur-[140px] dark:bg-accent/15 ${
          shouldReduceMotion ? "" : "animate-drift-2"
        }`}
      />

      {/* Drifting Ambient Glow Blob 3 (Deep Navy Indigo) */}
      <div
        className={`absolute top-2/3 left-10 h-[500px] w-[500px] rounded-full bg-primary-600/10 blur-[130px] dark:bg-primary-900/25 ${
          shouldReduceMotion ? "" : "animate-drift-3"
        }`}
      />

      {/* Subtle Noise Texture Overlay */}
      <div className="absolute inset-0 bg-noise opacity-40 mix-blend-overlay" />
    </div>
  );
}
