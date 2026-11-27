import * as React from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  bullets?: string[];
  className?: string;
}

export function FeatureCard({
  icon: Icon,
  title,
  description,
  bullets,
  className,
}: FeatureCardProps) {
  return (
    <div
      className={cn(
        "group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs backdrop-blur-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-glow-sm",
        className
      )}
    >
      <div>
        {/* Icon in tinted rounded square */}
        <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary transition-colors group-hover:border-primary/50 group-hover:bg-primary/20">
          <Icon className="size-5.5" />
        </div>

        <h3 className="text-lg font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
          {title}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>

      {bullets && bullets.length > 0 && (
        <ul className="mt-5 space-y-1.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          {bullets.map((bullet, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <span className="size-1 rounded-full bg-primary/80" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
