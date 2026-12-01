import { Card, CardContent } from "@/components/ui/card";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import { USER_KPI_CARDS, type UserStats } from "../config";

/**
 * The four KPI cards above the users table, rendered dynamically from
 * USER_KPI_CARDS in ../config — one card renderer, no per-card JSX.
 */
export function UsersKpiCards({ stats }: { stats: UserStats }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {USER_KPI_CARDS.map((def) => {
        const Icon = def.icon;
        const progress = def.progress(stats);
        return (
          <Card key={def.id} className="border border-border/80 bg-card shadow-2xs">
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{def.label}</span>
                <Icon className={def.iconClassName} />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                  {def.value(stats)}
                </span>
                <span
                  className={`text-xs text-muted-foreground${def.suffixClassName ? ` ${def.suffixClassName}` : ""}`}
                >
                  {def.suffix(stats)}
                </span>
              </div>
              <SegmentedProgress
                value={progress.value}
                max={progress.max}
                colorClass={progress.colorClass}
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
