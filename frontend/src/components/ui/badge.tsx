import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center rounded-full text-xs font-medium border transition-colors select-none",
  {
    variants: {
      variant: {
        default:
          "bg-secondary text-secondary-foreground border-transparent px-2.5 py-0.5",
        success:
          "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-2 py-0.5",
        warning:
          "bg-amber-500/10 text-amber-400 border-amber-500/20 px-2 py-0.5",
        error:
          "bg-rose-500/10 text-rose-400 border-rose-500/20 px-2 py-0.5",
        outline:
          "border-border text-muted-foreground px-2.5 py-0.5",
        pill:
          "border-border/80 bg-surface-elevated/90 text-foreground hover:border-primary/40 hover:bg-card px-3.5 py-1.5 shadow-2xs",
        glow:
          "border-primary/30 bg-primary/10 text-primary-300 shadow-[0_0_12px_rgba(59,130,246,0.2)] px-3 py-1",
        new:
          "border-emerald-500/20 text-emerald-400 bg-emerald-500/10 text-[10px] font-medium px-1.5 py-0.5",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props}>
      {children}
    </span>
  );
}
