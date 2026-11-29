"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/context/i18n-context";

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface OptionInfo {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

export interface SearchablePaginatedSelectProps<T> {
  value?: string | null;
  onChange?: (value: string | undefined) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  fetchPage: (params: {
    page: number;
    perPage: number;
    search: string;
  }) => Promise<PaginatedResult<T>>;
  resolveOption?: (value: string) => Promise<OptionInfo | null>;
  getOptionValue: (item: T) => string;
  getOptionLabel: (item: T) => string;
  getOptionDescription?: (item: T) => string | undefined;
  getOptionBadge?: (item: T) => string | undefined;
  pageSize?: number;
  disabled?: boolean;
  size?: "default" | "action" | "sm";
  allowClear?: boolean;
  className?: string;
  align?: "start" | "end" | "center";
}

export function SearchablePaginatedSelect<T>({
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  fetchPage,
  resolveOption,
  getOptionValue,
  getOptionLabel,
  getOptionDescription,
  getOptionBadge,
  pageSize = 10,
  disabled = false,
  size = "default",
  allowClear = false,
  className,
  align = "start",
}: SearchablePaginatedSelectProps<T>) {
  const { t } = useI18n();
  const effectivePlaceholder = placeholder || t("common.select_option", "Select an option...");
  const effectiveSearchPlaceholder = searchPlaceholder || t("common.search", "Search...");
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [data, setData] = React.useState<PaginatedResult<T>>({
    items: [],
    total: 0,
    page: 1,
    per_page: pageSize,
    total_pages: 1,
  });

  // Keep track of resolved label for initial or out-of-page values
  const [resolvedOption, setResolvedOption] = React.useState<OptionInfo | null>(null);

  // Debounce search query
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Load items when popover is open or pagination/search changes
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);

    fetchPage({
      page,
      perPage: pageSize,
      search: debouncedSearch.trim(),
    })
      .then((res) => {
        if (active) {
          setData(res);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch paginated options:", err);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open, page, pageSize, debouncedSearch, fetchPage]);

  // Resolve option label if current items do not contain value
  React.useEffect(() => {
    if (!value) {
      setResolvedOption(null);
      return;
    }

    const foundInCurrent = data.items.find((item) => getOptionValue(item) === value);
    if (foundInCurrent) {
      setResolvedOption({
        value,
        label: getOptionLabel(foundInCurrent),
        description: getOptionDescription ? getOptionDescription(foundInCurrent) : undefined,
        badge: getOptionBadge ? getOptionBadge(foundInCurrent) : undefined,
      });
      return;
    }

    if (resolveOption) {
      let active = true;
      resolveOption(value).then((opt) => {
        if (active && opt) {
          setResolvedOption(opt);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [value, data.items, getOptionValue, getOptionLabel, getOptionDescription, getOptionBadge, resolveOption]);

  const selectedDisplay = React.useMemo(() => {
    if (!value) return null;
    if (resolvedOption) return resolvedOption;
    const found = data.items.find((item) => getOptionValue(item) === value);
    if (found) {
      return {
        value,
        label: getOptionLabel(found),
        description: getOptionDescription ? getOptionDescription(found) : undefined,
        badge: getOptionBadge ? getOptionBadge(found) : undefined,
      };
    }
    return { value, label: value };
  }, [value, resolvedOption, data.items, getOptionValue, getOptionLabel, getOptionDescription, getOptionBadge]);

  const startIdx = data.total === 0 ? 0 : (data.page - 1) * data.per_page + 1;
  const endIdx = Math.min(data.page * data.per_page, data.total);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative inline-flex w-full items-center">
        <Popover.Trigger
          disabled={disabled}
          type="button"
          data-size={size}
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-2.5 py-1 text-sm transition-colors outline-none select-none text-left",
            "hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            "disabled:cursor-not-allowed disabled:opacity-50",
            "data-[size=action]:h-9 data-[size=default]:h-8 data-[size=sm]:h-7",
            className
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
            {selectedDisplay ? (
              <>
                {selectedDisplay.badge && (
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {selectedDisplay.badge}
                  </span>
                )}
                <span className="truncate font-medium text-foreground">
                  {selectedDisplay.label}
                </span>
              </>
            ) : (
              <span className="truncate text-muted-foreground">{effectivePlaceholder}</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 text-muted-foreground">
            {allowClear && value && !disabled && (
              <button
                type="button"
                className="hover:text-foreground p-0.5 rounded transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange?.(undefined);
                }}
              >
                <X className="size-3.5" />
              </button>
            )}
            <ChevronDown className="size-4 opacity-50" />
          </div>
        </Popover.Trigger>
      </div>

      <Popover.Portal>
        <Popover.Positioner
          align={align}
          side="bottom"
          sideOffset={4}
          className="isolate z-[100] outline-none"
        >
          <Popover.Popup className="w-80 sm:w-96 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            {/* Search Input */}
            <div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-1.5">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={effectiveSearchPlaceholder}
                className="w-full bg-transparent text-sm placeholder:text-muted-foreground outline-none"
                autoFocus
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-muted-foreground hover:text-foreground rounded p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* List / Options */}
            <div className="max-h-64 min-h-[140px] overflow-y-auto p-1 text-sm space-y-0.5">
              {loading ? (
                <div className="space-y-1.5 p-1.5">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : data.items.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  {t("common.no_records_found", "No matching options found.")}
                </div>
              ) : (
                data.items.map((item) => {
                  const itemVal = getOptionValue(item);
                  const isSelected = itemVal === value;
                  const itemLabel = getOptionLabel(item);
                  const itemDesc = getOptionDescription?.(item);
                  const itemBadge = getOptionBadge?.(item);

                  return (
                    <button
                      key={itemVal}
                      type="button"
                      onClick={() => {
                        onChange?.(itemVal);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted/80 focus-visible:bg-muted/80 outline-none cursor-pointer",
                        isSelected && "bg-muted font-medium text-foreground"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          {itemBadge && (
                            <Badge
                              variant="outline"
                              className="h-4.5 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                            >
                              {itemBadge}
                            </Badge>
                          )}
                          <span className="truncate text-sm text-foreground">
                            {itemLabel}
                          </span>
                        </div>
                        {itemDesc && (
                          <span className="truncate text-xs text-muted-foreground">
                            {itemDesc}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center pt-0.5">
                        {isSelected && <Check className="size-4 text-primary" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-border/80 px-2.5 py-1.5 text-xs text-muted-foreground bg-muted/20 rounded-b-md">
              <span className="tabular-nums font-mono">
                {data.total > 0
                  ? `${startIdx}–${endIdx} ${t("common.of", "of")} ${data.total}`
                  : `0 ${t("common.of", "of")} 0`}
              </span>
              <div className="flex items-center gap-1">
                <span className="tabular-nums font-mono mr-1">
                  {t("common.page", "Page")} {data.page}/{Math.max(1, data.total_pages)}
                </span>
                <button
                  type="button"
                  disabled={data.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 transition-colors"
                  aria-label={t("common.previous_page", "Previous Page")}
                >
                  <ChevronLeft className="size-3.5 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.total_pages || loading}
                  onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 transition-colors"
                  aria-label={t("common.next_page", "Next Page")}
                >
                  <ChevronRight className="size-3.5 rtl:rotate-180" />
                </button>
              </div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
