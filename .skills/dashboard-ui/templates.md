# Dashboard UI Templates & Snippets

Reusable TSX components and code patterns complying with [`.skills/dashboard-ui/SKILL.md`](SKILL.md).

---

## 1. Segmented Pill Progress Bar

```tsx
interface SegmentedPillProgressProps {
  totalSegments?: number;
  completedSegments: number;
  colorClass?: string; // e.g. "bg-emerald-500", "bg-blue-600", "bg-amber-500"
}

export function SegmentedPillProgress({
  totalSegments = 36,
  completedSegments,
  colorClass = "bg-emerald-500",
}: SegmentedPillProgressProps) {
  return (
    <div className="flex items-center gap-1 w-full overflow-hidden py-1">
      {Array.from({ length: totalSegments }).map((_, i) => {
        const isFilled = i < completedSegments;
        return (
          <div
            key={i}
            className={`h-2.5 flex-1 min-w-[3px] max-w-[6px] rounded-full transition-colors ${
              isFilled ? colorClass : "bg-zinc-200 dark:bg-zinc-800"
            }`}
          />
        );
      })}
    </div>
  );
}
```

---

## 2. KPI Metric Card with Segmented Bar

```tsx
import { SegmentedPillProgress } from "@/components/ui/segmented-progress";

interface KPICardProps {
  title: string;
  subtitle?: string;
  value: string;
  context?: string;
  progressPercent: number; // 0 to 100
  accentColor?: "emerald" | "blue" | "amber";
  badgeText?: string;
}

export function KPICard({
  title,
  subtitle,
  value,
  context,
  progressPercent,
  accentColor = "emerald",
  badgeText,
}: KPICardProps) {
  const colorMap = {
    emerald: "bg-emerald-500 text-emerald-600 border-emerald-200 bg-emerald-50/50",
    blue: "bg-blue-600 text-blue-600 border-blue-200 bg-blue-50/50",
    amber: "bg-amber-500 text-amber-600 border-amber-200 bg-amber-50/50",
  };

  const totalBars = 36;
  const filledBars = Math.round((progressPercent / 100) * totalBars);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            {title}
          </h4>
          {subtitle && (
            <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        {badgeText && (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-emerald-200 text-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
            {badgeText}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums">
          {value}
        </span>
        {context && (
          <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
            {context}
          </span>
        )}
      </div>

      <SegmentedPillProgress
        totalSegments={totalBars}
        completedSegments={filledBars}
        colorClass={
          accentColor === "emerald"
            ? "bg-emerald-500"
            : accentColor === "blue"
            ? "bg-blue-600"
            : "bg-amber-500"
        }
      />
    </div>
  );
}
```

---

## 3. Filter & Action Toolbar

```tsx
import { Calendar, Download } from "lucide-react";

interface FilterToolbarProps {
  activeTimeframe: string;
  onTimeframeChange: (val: string) => void;
  onExport?: () => void;
}

export function FilterToolbar({
  activeTimeframe,
  onTimeframeChange,
  onExport,
}: FilterToolbarProps) {
  const timeframes = ["Last 24 hours", "Last 7 days", "Last 30 days"];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* Segmented Pill Switcher */}
      <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg border border-zinc-200/60 dark:border-zinc-700/60 text-xs">
        {timeframes.map((tf) => {
          const isActive = activeTimeframe === tf;
          return (
            <button
              key={tf}
              type="button"
              onClick={() => onTimeframeChange(tf)}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                isActive
                  ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
              }`}
            >
              {tf}
            </button>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shadow-2xs"
          title="Date picker"
        >
          <Calendar className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onExport}
          className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-medium transition-colors shadow-2xs"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Report</span>
        </button>
      </div>
    </div>
  );
}
```

---

## 4. Ranked Horizontal Progress List Item

```tsx
interface RankedItemProps {
  rank: number;
  label: string;
  count: number | string;
  percent: number; // 0 to 100
  secondaryText?: string;
}

export function RankedItem({ rank, label, count, percent, secondaryText }: RankedItemProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 truncate">
          <span className="text-zinc-400 font-mono w-4 tabular-nums">{rank}.</span>
          <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">{label}</span>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-semibold text-zinc-950 dark:text-white">{count}</span>
          {secondaryText && <span className="text-zinc-400 text-[11px]">{secondaryText}</span>}
        </div>
      </div>
      <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-md overflow-hidden">
        <div
          className="h-full bg-zinc-900 dark:bg-zinc-200 rounded-md transition-all"
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>
    </div>
  );
}
```
