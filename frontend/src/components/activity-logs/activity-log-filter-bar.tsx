"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, RotateCcw, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ActivityLogFacetOption } from "@/lib/resources";
import {
  ACTIVITY_LOG_FILTER_FIELDS,
  formatEvent,
  type ActivityLogFilterFieldDef,
  type TranslateFn,
} from "./config";

interface MultiSelectProps {
  label: string;
  options: ActivityLogFacetOption[];
  selected: string[];
  placeholder: string;
  searchPlaceholder: string;
  onChange: (values: string[]) => void;
}

function FilterMultiSelect({
  label,
  options,
  selected,
  placeholder,
  searchPlaceholder,
  onChange,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    );
  }, [options, search]);

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((s) => s !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 min-w-[200px]">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          className="flex h-9 w-full items-center justify-between rounded-lg border border-input bg-background px-3 py-1 text-xs text-foreground shadow-xs transition-colors hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="truncate">
            {selected.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span className="font-medium text-foreground">
                {selected.length} selected
              </span>
            )}
          </span>
          <ChevronDown className="size-3.5 opacity-60 ml-2 shrink-0" />
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={4}
            className="isolate z-[100] outline-none"
          >
            <Popover.Popup className="w-64 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none">
              <div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-1.5">
                <Search className="size-3.5 shrink-0 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs placeholder:text-muted-foreground outline-none"
                  autoFocus
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="text-muted-foreground hover:text-foreground rounded p-0.5"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto p-1 space-y-0.5 text-xs">
                {filtered.length === 0 ? (
                  <div className="py-4 text-center text-xs text-muted-foreground">
                    No options found
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = selected.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleOption(opt.value)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted",
                          isSelected && "bg-muted/70 font-medium text-foreground"
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <Check className="size-3.5 shrink-0 text-zinc-900 dark:text-zinc-100" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export interface ActivityLogFilterBarProps {
  t: TranslateFn;
  eventTypes: ActivityLogFacetOption[];
  auditableTypes: ActivityLogFacetOption[];
  selectedEventTypes: string[];
  selectedAuditableTypes: string[];
  dateFrom: string;
  dateTo: string;
  search: string;
  /** Panel changes reset the page to 1; chip removals do not (as before). */
  onSelectedEventTypesChange: (values: string[]) => void;
  onSelectedAuditableTypesChange: (values: string[]) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onRemoveEventType: (value: string) => void;
  onRemoveAuditableType: (value: string) => void;
  onClearDates: () => void;
  onClearFilters: () => void;
}

/**
 * Filter-panel contents (fields + clear button + active-filter chips),
 * rendered from ACTIVITY_LOG_FILTER_FIELDS — no per-field JSX anywhere.
 * Rendered inside a `TableFiltersPanel` by the view.
 */
export function ActivityLogFilterBar({
  t,
  eventTypes,
  auditableTypes,
  selectedEventTypes,
  selectedAuditableTypes,
  dateFrom,
  dateTo,
  search,
  onSelectedEventTypesChange,
  onSelectedAuditableTypesChange,
  onDateFromChange,
  onDateToChange,
  onRemoveEventType,
  onRemoveAuditableType,
  onClearDates,
  onClearFilters,
}: ActivityLogFilterBarProps) {
  const hasActiveFilters = Boolean(
    selectedEventTypes.length > 0 ||
      selectedAuditableTypes.length > 0 ||
      dateFrom ||
      dateTo ||
      search.trim()
  );

  /** One filter field rendered from its def's kind. */
  const renderField = (def: ActivityLogFilterFieldDef) => {
    switch (def.kind) {
      case "multiselect": {
        const isEvent = def.key === "eventTypes";
        return (
          <FilterMultiSelect
            key={def.key}
            label={t(def.labelKey, def.labelFallback)}
            options={isEvent ? eventTypes : auditableTypes}
            selected={isEvent ? selectedEventTypes : selectedAuditableTypes}
            placeholder={t(def.labelKey, def.placeholderFallback ?? "")}
            searchPlaceholder={t(
              "common.search",
              def.searchPlaceholderFallback ?? ""
            )}
            onChange={
              isEvent
                ? onSelectedEventTypesChange
                : onSelectedAuditableTypesChange
            }
          />
        );
      }
      case "date": {
        const isFrom = def.key === "dateFrom";
        return (
          <div key={def.key} className="flex flex-col gap-1.5 min-w-[150px]">
            <Label
              htmlFor={def.inputId}
              className="text-xs font-medium text-muted-foreground"
            >
              {t(def.labelKey, def.labelFallback)}
            </Label>
            <Input
              id={def.inputId}
              type="date"
              size="action"
              value={isFrom ? dateFrom : dateTo}
              onChange={(e) =>
                isFrom
                  ? onDateFromChange(e.target.value)
                  : onDateToChange(e.target.value)
              }
            />
          </div>
        );
      }
    }
  };

  /** Chip groups rendered by one generic renderer — one per value list. */
  const chipGroups: Array<{
    key: string;
    prefix: string;
    items: string[];
    format: (value: string) => string;
    onRemove: (value: string) => void;
  }> = [
    {
      key: "ev",
      prefix: "Event: ",
      items: selectedEventTypes,
      format: formatEvent,
      onRemove: onRemoveEventType,
    },
    {
      key: "type",
      prefix: "Entity: ",
      items: selectedAuditableTypes,
      format: (value) => value,
      onRemove: onRemoveAuditableType,
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        {ACTIVITY_LOG_FILTER_FIELDS.map((def) => renderField(def))}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="action"
            onClick={onClearFilters}
            className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            <span>{t("common.clear_filters", "Clear Filters")}</span>
          </Button>
        )}
      </div>

      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <span className="text-[11px] font-medium text-muted-foreground mr-1">
            {t("common.filter", "Active Filters:")}
          </span>
          {chipGroups.map((group) =>
            group.items.map((value) => (
              <Badge
                key={`${group.key}-${value}`}
                variant="secondary"
                size="sm"
                className="gap-1 font-normal"
              >
                <span>
                  {group.prefix}
                  {group.format(value)}
                </span>
                <button
                  type="button"
                  onClick={() => group.onRemove(value)}
                  className="rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))
          )}

          {(dateFrom || dateTo) && (
            <Badge variant="secondary" size="sm" className="gap-1 font-normal">
              <span>
                Date: {dateFrom || "Start"} to {dateTo || "Now"}
              </span>
              <button
                type="button"
                onClick={onClearDates}
                className="rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
        </div>
      )}
    </>
  );
}
