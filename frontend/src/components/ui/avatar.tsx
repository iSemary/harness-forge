"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
}

export function Avatar({ className, size = "md", ...props }: AvatarProps) {
  const sizeClasses = {
    sm: "size-7 text-[11px]",
    md: "size-8 text-xs",
    lg: "size-9 text-sm",
  };

  return (
    <div
      data-slot="avatar"
      className={cn(
        "relative flex shrink-0 overflow-hidden rounded-full border border-border/80 bg-muted font-medium select-none items-center justify-center text-foreground",
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}

export function AvatarFallback({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      data-slot="avatar-fallback"
      className={cn("flex size-full items-center justify-center uppercase font-semibold text-muted-foreground", className)}
      {...props}
    >
      {children}
    </span>
  );
}
