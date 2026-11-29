"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  SearchablePaginatedSelect,
  type OptionInfo,
  type PaginatedResult,
} from "@/components/ui/searchable-paginated-select";

export interface FilterOption {
  value: string;
  label: string;
}

export interface TableFilterDef {
  key: string;
  label: string;
  valueType?: "select" | "text" | "date" | "async-select";
  options?: FilterOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  fetchOptions?: (params: { page: number; perPage: number; search: string }) => Promise<PaginatedResult<any>>;
  resolveOption?: (value: string) => Promise<OptionInfo | null>;
  getOptionValue?: (item: any) => string;
  getOptionLabel?: (item: any) => string;
  getOptionDescription?: (item: any) => string | undefined;
  getOptionBadge?: (item: any) => string | undefined;
  pageSize?: number;
}

export function TableFilterFields({
  definitions,
  values,
  onValueChange,
}: {
  definitions: TableFilterDef[];
  values: Record<string, string>;
  onValueChange: (key: string, value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      {definitions.map((def) => {
        const val = values[def.key] ?? "";
        if (def.valueType === "date") {
          return (
            <div key={def.key} className="flex flex-col gap-1.5 min-w-40">
              <Label className="text-xs text-muted-foreground">{def.label}</Label>
              <Input
                type="date"
                size="action"
                value={val}
                onChange={(e) => onValueChange(def.key, e.target.value)}
                aria-label={def.label}
              />
            </div>
          );
        }

        if (def.valueType === "async-select" && def.fetchOptions) {
          return (
            <div key={def.key} className="flex flex-col gap-1.5 min-w-48">
              <Label className="text-xs text-muted-foreground">{def.label}</Label>
              <SearchablePaginatedSelect
                value={val || undefined}
                onChange={(next) => onValueChange(def.key, next ?? "")}
                placeholder={def.placeholder ?? `All ${def.label}s`}
                searchPlaceholder={def.searchPlaceholder ?? `Search ${def.label}...`}
                fetchPage={def.fetchOptions}
                resolveOption={def.resolveOption}
                getOptionValue={(item: any) =>
                  def.getOptionValue ? def.getOptionValue(item) : String(item.value || item.id || item)
                }
                getOptionLabel={(item: any) =>
                  def.getOptionLabel ? def.getOptionLabel(item) : String(item.label || item.name || item)
                }
                getOptionDescription={(item: any) =>
                  def.getOptionDescription ? def.getOptionDescription(item) : item.description
                }
                getOptionBadge={(item: any) =>
                  def.getOptionBadge ? def.getOptionBadge(item) : item.badge || item.provider
                }
                pageSize={def.pageSize ?? 10}
                size="action"
                allowClear
              />
            </div>
          );
        }

        if (def.options && def.options.length > 0) {
          return (
            <div key={def.key} className="flex flex-col gap-1.5 min-w-40">
              <Label className="text-xs text-muted-foreground">{def.label}</Label>
              <Select
                value={val || "all"}
                onValueChange={(next) => onValueChange(def.key, next === "all" ? "" : String(next))}
              >
                <SelectTrigger size="action" className="w-full min-w-40">
                  <SelectValue placeholder={`All ${def.label}`} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {def.options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        }

        return (
          <div key={def.key} className="flex flex-col gap-1.5 min-w-44">
            <Label className="text-xs text-muted-foreground">{def.label}</Label>
            <Input
              size="action"
              value={val}
              placeholder={def.placeholder ?? def.label}
              onChange={(e) => onValueChange(def.key, e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
}
