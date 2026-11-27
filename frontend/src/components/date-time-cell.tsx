"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatFullDateTime, formatTableDateTime } from "@/lib/datetime";

export function DateTimeCell({
  value,
  placeholder = "—",
}: {
  value: unknown;
  placeholder?: string;
}) {
  const label = formatTableDateTime(value);
  if (!label) return <>{placeholder}</>;

  const full = formatFullDateTime(value) ?? label;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="whitespace-nowrap tabular-nums" tabIndex={0}>
            {label}
          </span>
        }
      />
      <TooltipContent side="top">{full}</TooltipContent>
    </Tooltip>
  );
}
