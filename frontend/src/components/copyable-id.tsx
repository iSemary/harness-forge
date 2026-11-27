"use client";

import * as React from "react";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { copyToClipboard, cn } from "@/lib/utils";

export interface CopyableIdProps {
  value: unknown;
  copyValue?: string;
  prefix?: string;
  className?: string;
  onClick?: (event: React.MouseEvent) => void;
  placeholder?: string;
}

export function CopyableId({
  value,
  copyValue,
  prefix = "",
  className,
  onClick,
  placeholder = "—",
}: CopyableIdProps) {
  const [copied, setCopied] = useState(false);

  if (value == null || value === "" || value === "—") {
    return <span className="text-muted-foreground">{placeholder}</span>;
  }

  const rawString = String(value);
  const textToCopy = copyValue ?? rawString;
  const displayString = `${prefix}${rawString}`;

  const handleCopy = async (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    const success = await copyToClipboard(textToCopy);
    if (success) {
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Failed to copy to clipboard.");
    }
  };

  const tooltipText = copied ? "Copied" : "Copy to clipboard";

  if (onClick) {
    return (
      <span className={cn("inline-flex items-center gap-1.5 font-medium tabular-nums", className)}>
        <span
          role="button"
          tabIndex={0}
          onClick={onClick}
          className="cursor-pointer hover:underline text-primary"
        >
          {displayString}
        </span>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex size-5 items-center justify-center rounded text-muted-foreground/70 transition-colors hover:text-foreground hover:bg-muted"
                aria-label={tooltipText}
              >
                {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
              </button>
            }
          />
          <TooltipContent side="top">{tooltipText}</TooltipContent>
        </Tooltip>
      </span>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "group inline-flex items-center gap-1.5 text-start font-medium tabular-nums text-foreground cursor-pointer rounded-sm transition-colors",
              className
            )}
            aria-label={`Copy to clipboard: ${displayString}`}
          >
            <span className="group-hover:underline underline-offset-2">{displayString}</span>
            {copied ? (
              <Check className="size-3.5 shrink-0 text-emerald-500" />
            ) : (
              <Copy className="size-3.5 shrink-0 text-muted-foreground/70 transition-colors group-hover:text-foreground" />
            )}
          </button>
        }
      />
      <TooltipContent side="top">{tooltipText}</TooltipContent>
    </Tooltip>
  );
}

export { CopyableId as IdCell };
