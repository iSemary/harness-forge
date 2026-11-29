"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCheck, Eye, RotateCcw, Search, Shield } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { getGroupedPermissions } from "@/features/roles/api";
import type { GroupedPermissions } from "@/features/roles/types";
import { useI18n } from "@/context/i18n-context";

interface PermissionMatrixProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

export default function PermissionMatrix({
  selectedIds,
  onChange,
  disabled = false,
}: PermissionMatrixProps) {
  const { t } = useI18n();
  const [grouped, setGrouped] = useState<GroupedPermissions>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    getGroupedPermissions()
      .then((data) => {
        if (active) setGrouped(data);
      })
      .catch(() => {
        if (active) setGrouped({});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const modules = useMemo(() => Object.keys(grouped), [grouped]);

  const filteredGrouped = useMemo(() => {
    if (!search.trim()) return grouped;
    const term = search.toLowerCase();
    const out: GroupedPermissions = {};
    for (const [mod, groups] of Object.entries(grouped)) {
      const matchedGroups: typeof groups = {};
      for (const [grp, perms] of Object.entries(groups)) {
        const filtered = perms.filter((p) => {
          const name = String(p.name ?? "").toLowerCase();
          const displayName = String(p.display_name ?? "").toLowerCase();
          const group = String(p.group ?? "").toLowerCase();
          return name.includes(term) || displayName.includes(term) || group.includes(term);
        });
        if (filtered.length > 0) {
          matchedGroups[grp] = filtered;
        }
      }
      if (Object.keys(matchedGroups).length > 0) {
        out[mod] = matchedGroups;
      }
    }
    return out;
  }, [grouped, search]);

  const togglePermission = (id: string) => {
    if (disabled) return;
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id]
    );
  };

  const selectAllInModule = (module: string) => {
    if (disabled) return;
    const allInModule = Object.values(grouped[module] || {}).flat();
    const ids = allInModule.map((p) => p.id);
    const merged = Array.from(new Set([...selectedIds, ...ids]));
    onChange(merged);
  };

  const applyReadOnlyPreset = () => {
    if (disabled) return;
    const readIds: string[] = [];
    for (const groups of Object.values(grouped)) {
      for (const perms of Object.values(groups)) {
        for (const p of perms) {
          const permissionName = String(p.name ?? "");
          if (
            permissionName.endsWith(":read") ||
            permissionName.endsWith(":query") ||
            permissionName.endsWith(".read") ||
            permissionName.endsWith(".view")
          ) {
            readIds.push(p.id);
          }
        }
      }
    }
    onChange(readIds);
  };

  const clearAll = () => {
    if (disabled) return;
    onChange([]);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
        <DotmSquare4 size={28} />
        <span className="text-xs">Loading permission catalog...</span>
      </div>
    );
  }

  if (modules.length === 0) {
    return (
      <p className="text-xs text-muted-foreground py-4">
        {t("roles.no_permissions_available", "No permissions available.")}
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Search and Quick Presets Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder={t("roles.search_permissions", "Search permissions...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={disabled}
            className="h-8 pl-8 text-xs"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={applyReadOnlyPreset}
          disabled={disabled}
          className="h-8 gap-1.5 text-xs font-medium"
        >
          <Eye className="size-3.5" />
          {t("roles.read_only_preset", "Read-Only Preset")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={clearAll}
          disabled={disabled || selectedIds.length === 0}
          className="h-8 gap-1.5 text-xs font-medium"
        >
          <RotateCcw className="size-3.5" />
          {t("roles.clear_all", "Clear All")}
        </Button>
      </div>

      {/* Module Tabs & Group Cards */}
      <Tabs defaultValue={modules[0]} className="w-full">
        <div className="border-b border-border/80 overflow-x-auto pb-px">
          <TabsList className="bg-transparent h-9 p-0 gap-1 inline-flex">
            {modules.map((mod) => (
              <TabsTrigger
                key={mod}
                value={mod}
                className="gap-1.5 text-xs py-1.5 px-3 rounded-md data-[state=active]:bg-zinc-100 dark:data-[state=active]:bg-zinc-800 data-[state=active]:text-foreground font-medium"
              >
                <Shield className="size-3.5" />
                <span>{mod}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {modules.map((mod) => {
          const modGroups = filteredGrouped[mod] || {};
          const groupEntries = Object.entries(modGroups);

          return (
            <TabsContent key={mod} value={mod} className="space-y-3 pt-3 mt-0 focus-visible:outline-none">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  {mod}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled}
                  className="h-7 gap-1 text-[11px] text-muted-foreground hover:text-foreground font-medium"
                  onClick={() => selectAllInModule(mod)}
                >
                  <CheckCheck className="size-3" />
                  {t("roles.select_all_in_module", "Select All in Module")}
                </Button>
              </div>

              {groupEntries.length === 0 ? (
                <div className="p-4 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  No matching permissions found in this module.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {groupEntries.map(([group, perms]) => (
                    <Card key={group} className="border border-border/80 bg-card shadow-2xs">
                      <CardHeader className="p-3 pb-2 border-b border-border/60">
                        <CardTitle className="text-xs font-semibold text-foreground">
                          {group}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-2.5 space-y-1.5">
                        {perms.map((perm) => {
                          const isChecked = selectedIds.includes(perm.id);
                          const actionBadge = perm.name.includes(":")
                            ? perm.name.split(":").pop()
                            : perm.name.split(".").pop();

                          return (
                            <label
                              key={perm.id}
                              className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60 cursor-pointer select-none"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Checkbox
                                  checked={isChecked}
                                  disabled={disabled}
                                  onCheckedChange={() => togglePermission(perm.id)}
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs font-medium text-foreground truncate">
                                    {perm.display_name || perm.name}
                                  </span>
                                  {perm.description && (
                                    <span className="text-[10px] text-muted-foreground truncate">
                                      {perm.description}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded shrink-0">
                                {actionBadge}
                              </span>
                            </label>
                          );
                        })}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
