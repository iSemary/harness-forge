"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/context/i18n-context";

type TableFiltersContextValue = {
  open: boolean;
  toggle: () => void;
  available: boolean;
  activeCount: number;
  triggerId: string;
  panelId: string;
};

const TableFiltersContext = React.createContext<TableFiltersContextValue | null>(null);

function useTableFilters() {
  const context = React.useContext(TableFiltersContext);
  if (!context) throw new Error("Table filter controls require TableFilters.");
  return context;
}

export function TableFilters({
  children,
  activeCount = 0,
  available = true,
  open: controlledOpen,
  onOpenChange,
}: {
  children: React.ReactNode;
  activeCount?: number;
  available?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const id = React.useId();
  const toggle = React.useCallback(() => {
    const next = !open;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  }, [open, isControlled, onOpenChange]);

  const value = React.useMemo(
    () => ({
      open,
      toggle,
      available,
      activeCount,
      triggerId: `${id}-filters-trigger`,
      panelId: `${id}-filters-panel`,
    }),
    [open, toggle, available, activeCount, id]
  );
  return <TableFiltersContext.Provider value={value}>{children}</TableFiltersContext.Provider>;
}

export function TableFiltersTrigger() {
  const { open, toggle, available, activeCount, triggerId, panelId } = useTableFilters();
  const { t } = useI18n();
  if (!available) return null;
  const filterLabel = t("common.filter", "Filters");
  return (
    <Button
      type="button"
      variant="outline"
      size="action"
      id={triggerId}
      aria-expanded={open}
      aria-controls={panelId}
      data-slot="table-filters-trigger"
      onClick={toggle}
    >
      <SlidersHorizontal />
      <span>{activeCount > 0 ? `${filterLabel} (${activeCount})` : filterLabel}</span>
    </Button>
  );
}

export function TableFiltersPanel({ children, className, ...props }: React.ComponentProps<"div">) {
  const { open, available, triggerId, panelId } = useTableFilters();
  return (
    <div
      {...props}
      id={panelId}
      role="region"
      aria-labelledby={triggerId}
      hidden={!available || !open}
      inert={!available || !open ? true : undefined}
      data-slot="table-filters-panel"
      className={cn(
        "rounded-lg border border-border bg-card p-4",
        className,
        (!available || !open) && "hidden"
      )}
    >
      {children}
    </div>
  );
}

export function countActiveTableFilters(
  values: Record<string, unknown>,
  groups: Record<string, string> = {}
) {
  const active = new Set<string>();
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "" || value === "all" || (Array.isArray(value) && value.length === 0)) {
      continue;
    }
    active.add(groups[key] ?? key.replace(/\[(?:from|to|min|max|gte|lte)\]$/, ""));
  }
  return active.size;
}
