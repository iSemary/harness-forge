import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
}

export function Logo({ className, showText = true }: LogoProps) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5 select-none group", className)}
      aria-label="HarnessForge Home"
    >
      {/* Brand Icon Mark */}
      <div className="relative flex items-center justify-center size-8 rounded-lg bg-surface-elevated border border-border/80 shadow-2xs group-hover:border-primary/50 transition-colors">
        <svg
          viewBox="0 0 24 24"
          className="size-4.5 text-primary"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Stylized Forge / Agent Harness Hex Matrix */}
          <path
            d="M12 2L3 7V17L12 22L21 17V7L12 2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-primary/40"
          />
          <path
            d="M12 6L7 9V15L12 18L17 15V9L12 6Z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-accent"
          />
          <circle cx="12" cy="12" r="2" fill="currentColor" className="text-primary" />
        </svg>
      </div>

      {showText && (
        <span className="font-bold text-lg tracking-tight text-foreground">
          Harness<span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Forge</span>
        </span>
      )}
    </Link>
  );
}
