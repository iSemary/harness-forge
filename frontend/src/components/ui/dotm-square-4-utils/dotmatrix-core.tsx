"use client";

import React, { type CSSProperties } from "react";
import type { DotMatrixPhase } from "./dotmatrix-hooks";

export type DotPattern = "full" | "diamond" | "outline" | "rose" | "cross" | "rings";
export type DotShape = "circle" | "square" | "diamond" | "hearts";

export interface DotAnimationContext {
  index: number;
  row: number;
  col: number;
  distanceFromCenter: number;
  angleFromCenter: number;
  radiusNormalized: number;
  manhattanDistance: number;
  phase: DotMatrixPhase;
  isActive: boolean;
  reducedMotion: boolean;
}

export interface DotAnimationResult {
  className?: string;
  style?: CSSProperties;
}

export type DotAnimationResolver = (ctx: DotAnimationContext) => DotAnimationResult;

export interface DotMatrixCommonProps {
  size?: number;
  dotSize?: number;
  color?: string;
  colorPreset?:
    | "solid-theme"
    | "solid-mint"
    | "grad-sunset"
    | "grad-ocean"
    | "grad-neon"
    | "grad-aurora"
    | "grad-fire"
    | "grad-prism";
  speed?: number;
  pattern?: DotPattern;
  dotShape?: DotShape;
  animated?: boolean;
  hoverAnimated?: boolean;
  muted?: boolean;
  bloom?: boolean;
  halo?: number;
  ariaLabel?: string;
  className?: string;
  dotClassName?: string;
  opacityBase?: number;
  opacityMid?: number;
  opacityPeak?: number;
  cellPadding?: number;
  boxSize?: number;
  minSize?: number;
}

export interface DotMatrixBaseProps extends DotMatrixCommonProps {
  phase: DotMatrixPhase;
  reducedMotion: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  animationResolver?: DotAnimationResolver;
}

const GRID_SIZE = 5;
const CENTER_COORD = Math.floor(GRID_SIZE / 2);
const MAX_RADIUS = Math.hypot(CENTER_COORD, CENTER_COORD);
const ALL_INDICES = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => i);

function rowMajorIndex(row: number, col: number): number {
  return row * GRID_SIZE + col;
}

function indexToCoord(index: number): { row: number; col: number } {
  return {
    row: Math.floor(index / GRID_SIZE),
    col: index % GRID_SIZE,
  };
}

// 16 dots on the outer perimeter in clockwise order
const OUTER_RING_COORDS: Array<[number, number]> = [
  [0, 0], [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 4], [2, 4], [3, 4], [4, 4],
  [4, 3], [4, 2], [4, 1], [4, 0],
  [3, 0], [2, 0], [1, 0],
];

const outerRingOrderMap = new Array<number>(GRID_SIZE * GRID_SIZE).fill(-1);
OUTER_RING_COORDS.forEach(([r, c], order) => {
  outerRingOrderMap[rowMajorIndex(r, c)] = order;
});

// 8 dots on the inner ring in anti-clockwise order
const MIDDLE_RING_COORDS: Array<[number, number]> = [
  [1, 1], [2, 1], [3, 1],
  [3, 2], [3, 3],
  [2, 3], [1, 3],
  [1, 2],
];

const middleRingOrderMap = new Array<number>(GRID_SIZE * GRID_SIZE).fill(-1);
MIDDLE_RING_COORDS.forEach(([r, c], order) => {
  middleRingOrderMap[rowMajorIndex(r, c)] = order;
});

export function outerRingClockwiseOrderValue(index: number): number {
  return outerRingOrderMap[index] ?? -1;
}

export function outerRingClockwiseNormFromIndex(index: number): number {
  const order = outerRingClockwiseOrderValue(index);
  return order >= 0 ? order / 15 : 0;
}

export function middleRingAntiClockwiseOrderValue(index: number): number {
  return middleRingOrderMap[index] ?? -1;
}

export function middleRingAntiClockwiseNormFromIndex(index: number): number {
  const order = middleRingAntiClockwiseOrderValue(index);
  return order >= 0 ? order / 7 : 0;
}

const PATTERNS: Record<DotPattern, number[]> = {
  full: ALL_INDICES,
  diamond: ALL_INDICES.filter((i) => {
    const { row, col } = indexToCoord(i);
    return Math.abs(row - CENTER_COORD) + Math.abs(col - CENTER_COORD) <= 2;
  }),
  outline: ALL_INDICES.filter((i) => {
    const { row, col } = indexToCoord(i);
    return row === 0 || row === GRID_SIZE - 1 || col === 0 || col === GRID_SIZE - 1;
  }),
  cross: ALL_INDICES.filter((i) => {
    const { row, col } = indexToCoord(i);
    return row === CENTER_COORD || col === CENTER_COORD;
  }),
  rings: ALL_INDICES.filter((i) => {
    const { row, col } = indexToCoord(i);
    const d = Math.hypot(row - CENTER_COORD, col - CENTER_COORD);
    return Math.round(d) === 1 || Math.round(d) === 2;
  }),
  rose: ALL_INDICES.filter((i) => {
    const { row, col } = indexToCoord(i);
    const x = col - CENTER_COORD;
    const y = row - CENTER_COORD;
    const angle = Math.atan2(y, x);
    const dist = Math.hypot(x, y);
    return Math.abs(Math.sin(3 * angle)) > 0.6 && dist >= 1;
  }),
};

const COLOR_PRESETS: Record<string, { fill: string; glow: string }> = {
  "solid-theme": { fill: "var(--color-dot-on)", glow: "var(--color-dot-on)" },
  "solid-mint": { fill: "#34d399", glow: "#34d399" },
  "grad-sunset": {
    fill: "linear-gradient(135deg, #ff5f6d 0%, #ffc371 52%, #ffe29a 100%)",
    glow: "#ff8b73",
  },
  "grad-ocean": {
    fill: "linear-gradient(140deg, #00c6ff 0%, #0072ff 48%, #4facfe 100%)",
    glow: "#2f8fff",
  },
  "grad-neon": {
    fill: "linear-gradient(145deg, #b4ff39 0%, #39ffb6 46%, #00d4ff 100%)",
    glow: "#59ffc8",
  },
  "grad-aurora": {
    fill: "linear-gradient(145deg, #ff3cac 0%, #784ba0 45%, #2b86c5 100%)",
    glow: "#9c64bf",
  },
  "grad-fire": {
    fill: "linear-gradient(145deg, #ff512f 0%, #dd2476 45%, #ffb347 100%)",
    glow: "#f96a5f",
  },
  "grad-prism": {
    fill: "linear-gradient(145deg, #12c2e9 0%, #c471ed 45%, #f64f59 100%)",
    glow: "#9e7de8",
  },
};

function resolveColors(color: string, preset?: string) {
  if (preset && COLOR_PRESETS[preset]) {
    return {
      resolvedColor: COLOR_PRESETS[preset].glow,
      dotFill: COLOR_PRESETS[preset].fill,
    };
  }
  return { resolvedColor: color, dotFill: color };
}

export function DotMatrixBase({
  size = 24,
  dotSize = 3,
  color = "currentColor",
  colorPreset,
  speed = 1,
  ariaLabel = "Loading",
  className,
  pattern = "full",
  dotShape = "circle",
  muted = false,
  bloom = false,
  halo = 0,
  dotClassName,
  phase,
  reducedMotion = false,
  onMouseEnter,
  onMouseLeave,
  animationResolver,
  opacityBase,
  opacityMid,
  opacityPeak,
  cellPadding,
  boxSize,
  minSize,
}: DotMatrixBaseProps) {
  const activeIndices = new Set(PATTERNS[pattern] ?? PATTERNS.full);
  const cycleTimeMultiplier = 1 / (speed > 0 ? speed : 1);

  const gap =
    cellPadding != null
      ? Math.max(0, cellPadding)
      : Math.max(1, Math.floor((size - dotSize * GRID_SIZE) / (GRID_SIZE - 1)));
  const matrixSpan =
    cellPadding != null ? dotSize * GRID_SIZE + gap * (GRID_SIZE - 1) : size;

  const outerDim = boxSize != null && boxSize > 0 ? boxSize : 0;
  const useWrapper = outerDim > 0;
  const scale = useWrapper && matrixSpan > 0 ? outerDim / matrixSpan : 1;

  const { resolvedColor, dotFill } = resolveColors(color, colorPreset);
  const step = dotSize + gap;

  const rootStyle: CSSProperties = {
    width: matrixSpan,
    height: matrixSpan,
    ["--dmx-speed" as string]: cycleTimeMultiplier,
    ["--dmx-dot-size" as string]: `${dotSize}px`,
    ["--dmx-halo-level" as string]: halo,
    ["--dmx-dot-fill" as string]: dotFill,
    color: resolvedColor,
    ...(opacityBase != null && { ["--dmx-opacity-base" as string]: opacityBase }),
    ...(opacityMid != null && { ["--dmx-opacity-mid" as string]: opacityMid }),
    ...(opacityPeak != null && { ["--dmx-opacity-peak" as string]: opacityPeak }),
    ...(useWrapper
      ? { transform: `scale(${scale})`, transformOrigin: "center center" }
      : { minWidth: minSize, minHeight: minSize }),
  };

  const dots = ALL_INDICES.map((idx) => {
    const { row, col } = indexToCoord(idx);
    const isActive = activeIndices.has(idx);
    const distFromCenter = Math.hypot(row - CENTER_COORD, col - CENTER_COORD);
    const angleFromCenter = Math.atan2(row - CENTER_COORD, col - CENTER_COORD);
    const radiusNorm = distFromCenter / MAX_RADIUS;
    const manhattan = Math.abs(row - CENTER_COORD) + Math.abs(col - CENTER_COORD);

    const xOffset = (col - CENTER_COORD) * step;
    const yOffset = (row - CENTER_COORD) * step;

    const resolved = animationResolver
      ? animationResolver({
          index: idx,
          row,
          col,
          distanceFromCenter: distFromCenter,
          angleFromCenter,
          radiusNormalized: radiusNorm,
          manhattanDistance: manhattan,
          phase,
          isActive,
          reducedMotion,
        })
      : {};

    const dotStyle: CSSProperties = {
      width: dotSize,
      height: dotSize,
      ["--dmx-distance" as string]: distFromCenter,
      ["--dmx-row" as string]: row,
      ["--dmx-col" as string]: col,
      ["--dmx-x" as string]: `${xOffset}px`,
      ["--dmx-y" as string]: `${yOffset}px`,
      ["--dmx-angle" as string]: angleFromCenter,
      ["--dmx-radius" as string]: radiusNorm,
      ["--dmx-manhattan" as string]: manhattan,
      ...resolved.style,
      ...(!isActive && {
        opacity: 0,
        visibility: "hidden" as const,
        pointerEvents: "none" as const,
        animation: "none",
      }),
    };

    const dotClasses = [
      "dmx-dot",
      !isActive && "dmx-inactive",
      dotClassName,
      resolved.className,
    ]
      .filter(Boolean)
      .join(" ");

    return <span key={idx} aria-hidden="true" className={dotClasses} style={dotStyle} />;
  });

  const matrixGrid = (
    <div
      className={[
        "dmx-root",
        `dmx-dot-shape-${dotShape}`,
        muted && "dmx-muted",
        bloom && "dmx-bloom",
        halo > 0 && "dmx-bloom-halo",
        !useWrapper && className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={rootStyle}
    >
      <div className="dmx-grid" style={{ gap }}>
        {dots}
      </div>
    </div>
  );

  if (useWrapper) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={ariaLabel}
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: outerDim,
          height: outerDim,
          minWidth: minSize,
          minHeight: minSize,
          overflow: "hidden",
        }}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        {matrixGrid}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={className}
    >
      {matrixGrid}
    </div>
  );
}
