import * as React from "react";
import { cn } from "@/lib/utils";

interface GradientTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  glow?: boolean;
}

export function GradientText({
  children,
  className,
  glow = false,
  ...props
}: GradientTextProps) {
  return (
    <span
      className={cn(
        "bg-gradient-to-r from-primary via-primary-400 to-accent bg-clip-text text-transparent",
        glow && "dark:[text-shadow:0_0_35px_rgba(59,130,246,0.35)]",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
