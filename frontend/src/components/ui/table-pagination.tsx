"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/context/i18n-context";

function subscribeViewport(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}
const narrowViewport = () => window.innerWidth < 640;
const serverViewport = () => false;

function pageLinks(current: number, total: number, compact: boolean): Array<number | "…"> {
  if (total <= 1) return [];
  if (compact) {
    const numbers = [...new Set([0, current, total - 1])].sort((a, b) => a - b);
    return numbers.flatMap((page, index) =>
      index > 0 && page > numbers[index - 1] + 1 ? ["…", page] : [page]
    );
  }
  if (total <= 9) return Array.from({ length: total }, (_, page) => page);
  let start = Math.max(1, current - 2);
  let end = Math.min(total - 2, current + 2);
  if (current < 4) end = Math.min(total - 2, 5);
  else if (current > total - 5) start = Math.max(1, total - 6);
  return [
    0,
    ...(start > 1 ? ["…" as const] : []),
    ...Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index),
    ...(end < total - 2 ? ["…" as const] : []),
    total - 1,
  ];
}

type TablePaginationProps = {
  pageIndex: number;
  pageCount: number;
  canPrevious: boolean;
  canNext: boolean;
  onFirst: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onLast: () => void;
  onPageChange: (page: number) => void;
  summary?: ReactNode;
};

export function TablePagination({
  pageIndex,
  pageCount,
  canPrevious,
  canNext,
  onFirst,
  onPrevious,
  onNext,
  onLast,
  onPageChange,
  summary,
}: TablePaginationProps) {
  const { t } = useI18n();
  const compact = useSyncExternalStore(subscribeViewport, narrowViewport, serverViewport);
  const pages = useMemo(() => pageLinks(pageIndex, pageCount, compact), [pageIndex, pageCount, compact]);

  const navigationButton = (label: string, action: () => void, disabled: boolean, icon: ReactNode) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button type="button" variant="outline" size="icon" onClick={action} disabled={disabled} aria-label={label}>
            {icon}
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div data-slot="table-pagination" className="flex flex-wrap items-center justify-between gap-2">
      <div data-slot="table-pagination-summary" className="text-start text-sm text-muted-foreground">
        {summary}
      </div>
      <div data-slot="table-pagination-controls" className="ms-auto flex flex-nowrap items-center gap-1">
        {navigationButton(t("common.first_page", "First page"), onFirst, !canPrevious, <ChevronFirst className="rtl:rotate-180" />)}
        {navigationButton(t("common.previous_page", "Previous page"), onPrevious, !canPrevious, <ChevronLeft className="rtl:rotate-180" />)}
        {pages.map((page, index) =>
          page === "…" ? (
            <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1 text-xs text-muted-foreground">
              …
            </span>
          ) : (
            <Tooltip key={page}>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    size="icon"
                    variant={page === pageIndex ? "default" : "outline"}
                    aria-current={page === pageIndex ? "page" : undefined}
                    aria-label={`Go to page ${page + 1}`}
                    onClick={() => onPageChange(page)}
                  >
                    {page + 1}
                  </Button>
                }
              />
              <TooltipContent>{page + 1}</TooltipContent>
            </Tooltip>
          )
        )}
        {navigationButton(t("common.next_page", "Next page"), onNext, !canNext, <ChevronRight className="rtl:rotate-180" />)}
        {navigationButton(t("common.last_page", "Last page"), onLast, !canNext, <ChevronLast className="rtl:rotate-180" />)}
      </div>
    </div>
  );
}
