import React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedPillProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  totalSegments?: number;
  completedSegments: number;
  colorClass?: string;
}

export function SegmentedPillProgress({
  totalSegments = 36,
  completedSegments,
  colorClass = "bg-emerald-500",
  className,
  ...props
}: SegmentedPillProgressProps) {
  return (
    <div className={cn("flex items-center gap-1 w-full overflow-hidden py-1", className)} {...props}>
      {Array.from({ length: totalSegments }).map((_, i) => {
        const isFilled = i < completedSegments;
        return (
          <div
            key={i}
            className={cn(
              "h-2.5 flex-1 min-w-[3px] max-w-[6px] rounded-full transition-colors",
              isFilled ? colorClass : "bg-zinc-200 dark:bg-zinc-800"
            )}
          />
        );
      })}
    </div>
  );
}
