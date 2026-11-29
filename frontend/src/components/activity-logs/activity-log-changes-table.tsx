"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Columns2,
  FileCode,
  Minus,
  Pencil,
  Plus,
  Search,
  Table as TableIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type ChangeType = "added" | "removed" | "modified" | "unchanged";

export interface DiffRow {
  key: string;
  displayLabel: string;
  oldValue: unknown;
  newValue: unknown;
  type: ChangeType;
}

export function tryParseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      // Fallback to raw string
    }
  }
  return value;
}

export function areValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a === "object" && typeof b === "object" && a !== null && b !== null) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}

export function formatKeyLabel(key: string): string {
  const segments = key.split(".");
  return segments
    .map((seg) =>
      seg
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase())
        .trim()
    )
    .join(" → ");
}

export function normalizeAuditObjects(
  rawOld: Record<string, unknown> | null | undefined,
  rawNew: Record<string, unknown> | null | undefined
): { oldObj: Record<string, unknown>; newObj: Record<string, unknown> } {
  let oldObj =
    rawOld && typeof rawOld === "object" && !Array.isArray(rawOld) ? { ...rawOld } : {};
  let newObj =
    rawNew && typeof rawNew === "object" && !Array.isArray(rawNew) ? { ...rawNew } : {};

  // If the single top-level key is "value" or "settings", unwrap it
  const oldKeys = Object.keys(oldObj);
  const newKeys = Object.keys(newObj);
  const isOnlyValueOld = oldKeys.length === 1 && (oldKeys[0] === "value" || oldKeys[0] === "settings");
  const isOnlyValueNew = newKeys.length === 1 && (newKeys[0] === "value" || newKeys[0] === "settings");
  const isValueKey =
    (isOnlyValueOld && isOnlyValueNew) ||
    (isOnlyValueOld && newKeys.length === 0) ||
    (isOnlyValueNew && oldKeys.length === 0);

  if (isValueKey) {
    const k = oldKeys[0] || newKeys[0];
    const parsedOld = tryParseJson(oldObj[k]);
    const parsedNew = tryParseJson(newObj[k]);
    if (
      (parsedOld && typeof parsedOld === "object" && !Array.isArray(parsedOld)) ||
      (parsedNew && typeof parsedNew === "object" && !Array.isArray(parsedNew))
    ) {
      oldObj =
        parsedOld && typeof parsedOld === "object" && !Array.isArray(parsedOld)
          ? (parsedOld as Record<string, unknown>)
          : {};
      newObj =
        parsedNew && typeof parsedNew === "object" && !Array.isArray(parsedNew)
          ? (parsedNew as Record<string, unknown>)
          : {};
    }
  }

  return { oldObj, newObj };
}

export function flattenRecord(
  obj: Record<string, unknown>,
  prefix = ""
): Record<string, unknown> {
  const flattened: Record<string, unknown> = {};

  for (const [key, rawVal] of Object.entries(obj)) {
    const val = tryParseJson(rawVal);
    const fullPath = prefix ? `${prefix}.${key}` : key;

    if (
      val !== null &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      Object.keys(val).length > 0
    ) {
      Object.assign(flattened, flattenRecord(val as Record<string, unknown>, fullPath));
    } else {
      flattened[fullPath] = val;
    }
  }

  return flattened;
}

export function computeAuditDiff(
  rawOld: Record<string, unknown> | null | undefined,
  rawNew: Record<string, unknown> | null | undefined
): DiffRow[] {
  const { oldObj, newObj } = normalizeAuditObjects(rawOld, rawNew);
  const flatOld = flattenRecord(oldObj);
  const flatNew = flattenRecord(newObj);

  const allKeys = Array.from(new Set([...Object.keys(flatOld), ...Object.keys(flatNew)]));
  allKeys.sort((a, b) => a.localeCompare(b));

  const rows: DiffRow[] = [];

  for (const key of allKeys) {
    const hasOld = Object.prototype.hasOwnProperty.call(flatOld, key);
    const hasNew = Object.prototype.hasOwnProperty.call(flatNew, key);
    const oldVal = flatOld[key];
    const newVal = flatNew[key];

    let type: ChangeType = "unchanged";
    if (!hasOld && hasNew) {
      type = "added";
    } else if (hasOld && !hasNew) {
      type = "removed";
    } else if (!areValuesEqual(oldVal, newVal)) {
      type = "modified";
    }

    rows.push({
      key,
      displayLabel: formatKeyLabel(key),
      oldValue: hasOld ? oldVal : undefined,
      newValue: hasNew ? newVal : undefined,
      type,
    });
  }

  return rows;
}

export function renderFormattedValue(val: unknown) {
  if (val === undefined) {
    return <span className="text-muted-foreground/60 select-none font-mono text-xs">—</span>;
  }
  if (val === null) {
    return <span className="font-mono text-xs text-muted-foreground italic">null</span>;
  }
  if (typeof val === "boolean") {
    return val ? (
      <span className="inline-flex items-center font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
        true
      </span>
    ) : (
      <span className="inline-flex items-center font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20">
        false
      </span>
    );
  }
  if (typeof val === "number") {
    return (
      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
        {val}
      </span>
    );
  }
  if (typeof val === "string") {
    if (val === "") {
      return <span className="text-muted-foreground/70 italic text-xs font-mono">(empty)</span>;
    }
    if (val.startsWith("/") || val.startsWith("http://") || val.startsWith("https://")) {
      return (
        <span className="font-mono text-xs text-foreground break-all">
          {val}
        </span>
      );
    }
    return <span className="text-xs font-medium text-foreground break-all">{val}</span>;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) {
      return <span className="text-muted-foreground/70 italic font-mono text-xs">[]</span>;
    }
    const isAllPrimitives = val.every((item) => typeof item !== "object" || item === null);
    if (isAllPrimitives) {
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((item, idx) => (
            <span
              key={idx}
              className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-muted text-foreground border border-border/60"
            >
              {item === null ? "null" : String(item)}
            </span>
          ))}
        </div>
      );
    }
    return (
      <pre className="max-h-28 overflow-auto rounded bg-muted/60 p-1.5 font-mono text-xs text-foreground border border-border/60">
        {JSON.stringify(val, null, 2)}
      </pre>
    );
  }
  if (typeof val === "object") {
    return (
      <pre className="max-h-28 overflow-auto rounded bg-muted/60 p-1.5 font-mono text-xs text-foreground border border-border/60">
        {JSON.stringify(val, null, 2)}
      </pre>
    );
  }
  return <span className="text-xs text-foreground">{String(val)}</span>;
}

export interface ActivityLogChangesTableProps {
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  className?: string;
}

export function ActivityLogChangesTable({
  oldValues,
  newValues,
  className,
}: ActivityLogChangesTableProps) {
  const diffRows = useMemo(
    () => computeAuditDiff(oldValues, newValues),
    [oldValues, newValues]
  );

  const stats = useMemo(() => {
    const total = diffRows.length;
    const modified = diffRows.filter((r) => r.type === "modified").length;
    const added = diffRows.filter((r) => r.type === "added").length;
    const removed = diffRows.filter((r) => r.type === "removed").length;
    const unchanged = diffRows.filter((r) => r.type === "unchanged").length;
    const changed = modified + added + removed;
    return { total, modified, added, removed, unchanged, changed };
  }, [diffRows]);

  const [activeTab, setActiveTab] = useState<"all" | "changed" | "added" | "modified" | "removed">(
    stats.changed > 0 ? "changed" : "all"
  );
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "split">("table");

  const filteredRows = useMemo(() => {
    return diffRows.filter((row) => {
      if (activeTab === "changed" && row.type === "unchanged") return false;
      if (activeTab === "modified" && row.type !== "modified") return false;
      if (activeTab === "added" && row.type !== "added") return false;
      if (activeTab === "removed" && row.type !== "removed") return false;

      if (!search.trim()) return true;
      const term = search.toLowerCase();
      const keyMatch =
        row.key.toLowerCase().includes(term) || row.displayLabel.toLowerCase().includes(term);
      const oldMatch = String(row.oldValue ?? "").toLowerCase().includes(term);
      const newMatch = String(row.newValue ?? "").toLowerCase().includes(term);
      return keyMatch || oldMatch || newMatch;
    });
  }, [diffRows, activeTab, search]);

  const formattedOldJson = useMemo(() => {
    const { oldObj } = normalizeAuditObjects(oldValues, newValues);
    return JSON.stringify(oldObj, null, 2);
  }, [oldValues, newValues]);

  const formattedNewJson = useMemo(() => {
    const { newObj } = normalizeAuditObjects(oldValues, newValues);
    return JSON.stringify(newObj, null, 2);
  }, [oldValues, newValues]);

  if (stats.total === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 p-8 text-center text-sm text-muted-foreground">
        No properties recorded for this audit entry.
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {stats.changed === 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-muted/40 p-3 text-xs text-muted-foreground">
          <AlertCircle className="size-4 shrink-0 text-muted-foreground mt-0.5" />
          <div>
            <span className="font-semibold text-foreground">Identical record state:</span>{" "}
            All properties match between the previous and updated state (saved without value changes).
          </div>
        </div>
      )}

      {/* Toolbar: Filter Pills, Search Bar, View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {stats.changed > 0 && (
            <Button
              type="button"
              variant={activeTab === "changed" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("changed")}
              className="text-xs h-7 px-2"
            >
              Changed ({stats.changed})
            </Button>
          )}
          <Button
            type="button"
            variant={activeTab === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("all")}
            className="text-xs h-7 px-2"
          >
            All Fields ({stats.total})
          </Button>
          {stats.modified > 0 && (
            <Button
              type="button"
              variant={activeTab === "modified" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("modified")}
              className="text-xs h-7 px-2"
            >
              Modified ({stats.modified})
            </Button>
          )}
          {stats.added > 0 && (
            <Button
              type="button"
              variant={activeTab === "added" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("added")}
              className="text-xs h-7 px-2"
            >
              Added ({stats.added})
            </Button>
          )}
          {stats.removed > 0 && (
            <Button
              type="button"
              variant={activeTab === "removed" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("removed")}
              className="text-xs h-7 px-2"
            >
              Removed ({stats.removed})
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-40 sm:w-52">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter properties..."
              className="h-7 pl-7 text-xs"
            />
          </div>

          <div className="flex items-center rounded-md border border-border p-0.5 bg-muted/40">
            <Button
              type="button"
              variant={viewMode === "table" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setViewMode("table")}
              title="Table view"
              className="size-6"
            >
              <TableIcon className="size-3" />
            </Button>
            <Button
              type="button"
              variant={viewMode === "split" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setViewMode("split")}
              title="Split JSON view"
              className="size-6"
            >
              <Columns2 className="size-3" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content: Table or Split JSON */}
      {viewMode === "table" ? (
        <div className="rounded-lg border border-border overflow-hidden bg-background">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="w-1/3 py-2 text-xs font-semibold">Property</TableHead>
                <TableHead className="w-1/3 py-2 text-xs font-semibold">Previous Value</TableHead>
                <TableHead className="w-1/3 py-2 text-xs font-semibold">New Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center text-xs text-muted-foreground">
                    No matching properties found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => {
                  const isModified = row.type === "modified";
                  const isAdded = row.type === "added";
                  const isRemoved = row.type === "removed";

                  return (
                    <TableRow
                      key={row.key}
                      className={cn(
                        "transition-colors text-xs border-b border-border/60",
                        isModified && "bg-amber-500/5 hover:bg-amber-500/10",
                        isAdded && "bg-emerald-500/5 hover:bg-emerald-500/10",
                        isRemoved && "bg-rose-500/5 hover:bg-rose-500/10"
                      )}
                    >
                      <TableCell className="font-mono py-2 align-top">
                        <div className="flex items-center gap-1.5">
                          {isModified && (
                            <span className="flex size-4 shrink-0 items-center justify-center rounded bg-amber-500/20 text-amber-700 dark:text-amber-400">
                              <Pencil className="size-2.5" />
                            </span>
                          )}
                          {isAdded && (
                            <span className="flex size-4 shrink-0 items-center justify-center rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400">
                              <Plus className="size-2.5" />
                            </span>
                          )}
                          {isRemoved && (
                            <span className="flex size-4 shrink-0 items-center justify-center rounded bg-rose-500/20 text-rose-700 dark:text-rose-400">
                              <Minus className="size-2.5" />
                            </span>
                          )}
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground">{row.displayLabel}</span>
                            <span className="text-[10px] text-muted-foreground">{row.key}</span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell
                        className={cn(
                          "py-2 align-top max-w-[240px]",
                          isRemoved && "line-through text-muted-foreground"
                        )}
                      >
                        {renderFormattedValue(row.oldValue)}
                      </TableCell>

                      <TableCell className="py-2 align-top max-w-[240px]">
                        {renderFormattedValue(row.newValue)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5 rounded-lg border border-border p-3 bg-muted/20">
            <div className="flex items-center justify-between text-muted-foreground font-semibold pb-1 border-b border-border/80">
              <span>Previous State</span>
              <FileCode className="size-3.5" />
            </div>
            <pre className="font-mono text-[11px] overflow-auto max-h-96 text-foreground p-2 bg-background rounded border border-border/60">
              {formattedOldJson}
            </pre>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border p-3 bg-muted/20">
            <div className="flex items-center justify-between text-muted-foreground font-semibold pb-1 border-b border-border/80">
              <span>New State</span>
              <FileCode className="size-3.5" />
            </div>
            <pre className="font-mono text-[11px] overflow-auto max-h-96 text-foreground p-2 bg-background rounded border border-border/60">
              {formattedNewJson}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
