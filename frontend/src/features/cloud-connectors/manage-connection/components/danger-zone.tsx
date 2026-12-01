"use client";

import { useI18n } from "@/context/i18n-context";
import { Button } from "@/components/ui/button";
import { DANGER_ACTIONS, type DangerActionId } from "../config";

interface DangerZoneProps {
  onAction: (id: DangerActionId) => void;
}

/** Both destructive rows rendered from DANGER_ACTIONS — no per-action JSX. */
export function DangerZone({ onAction }: DangerZoneProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-2 pt-2">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
        Destructive Actions
      </h4>
      {DANGER_ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <div
            key={action.id}
            className="rounded-lg border border-red-200 dark:border-red-950/60 p-3 bg-red-50/30 dark:bg-red-950/20 flex items-center justify-between"
          >
            <div>
              <div className="text-xs font-medium text-red-900 dark:text-red-200">
                {action.title}
              </div>
              <div className="text-[11px] text-red-700/80 dark:text-red-400">
                {action.description}
              </div>
            </div>
            <Button
              type="button"
              variant={action.buttonVariant}
              size="sm"
              onClick={() => onAction(action.id)}
              className={action.buttonClassName}
            >
              <Icon className="size-3.5 me-1" />
              <span>{t(action.labelKey, action.labelFallback)}</span>
            </Button>
          </div>
        );
      })}
    </div>
  );
}
