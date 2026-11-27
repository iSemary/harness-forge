"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface MarqueeProps {
  children: React.ReactNode;
  direction?: "left" | "right";
  speed?: number;
  pauseOnHover?: boolean;
  className?: string;
}

export function Marquee({
  children,
  direction = "left",
  speed = 35,
  pauseOnHover = true,
  className,
}: MarqueeProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      className={cn(
        "group relative flex overflow-hidden select-none [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]",
        className
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-around gap-8 py-3",
          shouldReduceMotion
            ? ""
            : pauseOnHover
            ? "animate-marquee group-hover:[animation-play-state:paused]"
            : "animate-marquee"
        )}
        style={{
          animationDuration: `${speed}s`,
          animationDirection: direction === "right" ? "reverse" : "normal",
        }}
      >
        {children}
        {children}
      </div>
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-around gap-8 py-3",
          shouldReduceMotion
            ? "hidden"
            : pauseOnHover
            ? "animate-marquee group-hover:[animation-play-state:paused]"
            : "animate-marquee"
        )}
        style={{
          animationDuration: `${speed}s`,
          animationDirection: direction === "right" ? "reverse" : "normal",
        }}
      >
        {children}
        {children}
      </div>
    </div>
  );
}
