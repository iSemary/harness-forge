"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface AnimatedBeamProps {
  className?: string;
  orientation?: "horizontal" | "vertical";
  duration?: number;
}

export function AnimatedBeam({
  className,
  orientation = "horizontal",
  duration = 3,
}: AnimatedBeamProps) {
  const shouldReduceMotion = useReducedMotion();
  const isHorizontal = orientation === "horizontal";

  if (shouldReduceMotion) {
    return (
      <div
        className={cn(
          "bg-border/60",
          isHorizontal ? "h-[2px] w-full" : "w-[2px] h-full",
          className
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-border/50 rounded-full",
        isHorizontal ? "h-[2px] w-full" : "w-[2px] h-full",
        className
      )}
      aria-hidden="true"
    >
      <motion.div
        className={cn(
          "absolute bg-gradient-to-r from-transparent via-accent to-primary shadow-[0_0_12px_rgba(34,211,238,0.8)] rounded-full",
          isHorizontal
            ? "h-full w-24 top-0"
            : "w-full h-24 left-0 bg-gradient-to-b from-transparent via-accent to-primary"
        )}
        animate={
          isHorizontal
            ? { x: ["-100%", "500%"] }
            : { y: ["-100%", "500%"] }
        }
        transition={{
          repeat: Infinity,
          duration,
          ease: "linear",
        }}
      />
    </div>
  );
}
