"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

export function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(mediaQuery.matches);
    };
    update();
    mediaQuery.addEventListener("change", update);
    return () => {
      mediaQuery.removeEventListener("change", update);
    };
  }, []);

  return reducedMotion;
}

export type DotMatrixPhase = "idle" | "loadingRipple" | "collapse" | "hoverRipple";

export interface UseDotMatrixPhasesOptions {
  animated?: boolean;
  hoverAnimated?: boolean;
  speed?: number;
}

export function useDotMatrixPhases({
  animated = false,
  hoverAnimated = false,
  speed = 1,
}: UseDotMatrixPhasesOptions) {
  const safeSpeed = speed > 0 ? speed : 1;
  const isAnimated = Boolean(animated && !hoverAnimated);
  const [hoverPhase, setHoverPhase] = useState<DotMatrixPhase>("idle");
  const timeoutsRef = useRef<number[]>([]);
  const tokenRef = useRef(0);

  const clearTimeouts = useCallback(() => {
    for (let i = 0; i < timeoutsRef.current.length; i += 1) {
      window.clearTimeout(timeoutsRef.current[i]);
    }
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    tokenRef.current += 1;
    clearTimeouts();
    return clearTimeouts;
  }, [isAnimated, hoverAnimated, clearTimeouts]);

  const onMouseEnter = useCallback(() => {
    if (!hoverAnimated || isAnimated) return;
    clearTimeouts();
    const currentToken = ++tokenRef.current;
    setHoverPhase("collapse");
    const delay = Math.max(1, Math.round(300 / safeSpeed));
    const timer = window.setTimeout(() => {
      if (tokenRef.current === currentToken) {
        setHoverPhase("hoverRipple");
      }
    }, delay);
    timeoutsRef.current.push(timer);
  }, [hoverAnimated, isAnimated, safeSpeed, clearTimeouts]);

  const onMouseLeave = useCallback(() => {
    if (!hoverAnimated || isAnimated) return;
    tokenRef.current += 1;
    clearTimeouts();
    setHoverPhase("idle");
  }, [hoverAnimated, isAnimated, clearTimeouts]);

  const phase: DotMatrixPhase = isAnimated
    ? "loadingRipple"
    : hoverAnimated
    ? hoverPhase
    : "idle";

  return useMemo(
    () => ({ phase, onMouseEnter, onMouseLeave }),
    [phase, onMouseEnter, onMouseLeave]
  );
}
