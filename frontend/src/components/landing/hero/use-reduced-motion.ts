"use client";

import { useReducedMotion as useMotionReducedMotion } from "motion/react";

export function useReducedMotion(): boolean {
  const reduced = useMotionReducedMotion();
  return Boolean(reduced);
}
