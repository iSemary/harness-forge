import * as React from "react";
import { cn } from "@/lib/utils";

interface SectionDividerProps {
  className?: string;
}

export function SectionDivider({ className }: SectionDividerProps) {
  return (
    <div
      className={cn("relative mx-auto w-full max-w-7xl px-4 sm:px-6 my-4", className)}
      aria-hidden="true"
    >
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-border to-transparent" />
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto h-[1px] w-1/3 bg-gradient-to-r from-transparent via-primary/40 to-transparent blur-[1px]" />
    </div>
  );
}
