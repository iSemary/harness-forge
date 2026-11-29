"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Globe, ShieldAlert } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { DateTimeCell } from "@/components/date-time-cell";
import api from "@/lib/api";
import {
  createLandlordTranslation,
  deleteLandlordTranslation,
  listLandlordTranslations,
  updateLandlordTranslation,
  type LanguageRow,
  type TranslationRow,
} from "@/lib/resources";
import { useAuth } from "@/context/auth-context";
import { getLandlordUrl, isLandlordHost } from "@/lib/tenant";

const columns: ColumnDef<TranslationRow>[] = [
  {
    accessorKey: "group",
    header: "Group",
    cell: ({ row }) => (
      <Badge variant="outline" size="sm" className="font-mono text-[10px] h-5 text-muted-foreground border-border/80">
        {row.original.group}
      </Badge>
    ),
  },
  {
    accessorKey: "key",
    header: "Key",
    cell: ({ row }) => (
      <span className="font-mono text-xs text-foreground font-medium">
        {row.original.key}
      </span>
    ),
  },
  {
    accessorKey: "language_code",
    header: "Language",
    cell: ({ row }) => (
      <Badge variant="secondary" size="sm" className="font-mono text-[10px] h-5 uppercase">
        {row.original.language_code}
      </Badge>
    ),
  },
  {
    accessorKey: "value",
    header: "Value",
    cell: ({ row }) => (
      <span className="text-sm font-normal text-foreground line-clamp-2 max-w-md">
        {row.original.value}
      </span>
    ),
  },
  {
    accessorKey: "updated_at",
    header: "Updated",
    cell: ({ row }) => <DateTimeCell value={row.original.updated_at} />,
  },
];

export default function TranslationsPage() {
  const { user, loading } = useAuth();
  const [availableLanguages, setAvailableLanguages] = useState<LanguageRow[]>([]);

  useEffect(() => {
    let active = true;
    api
      .get<LanguageRow[]>("/languages")
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setAvailableLanguages(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isLandlord = Boolean(
    user?.is_super_admin ||
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host))
  );

  const config = useMemo<SimpleCRUDConfig<TranslationRow>>(() => {
    const langOptions = availableLanguages.length > 0
      ? availableLanguages.map((l) => ({
          value: l.code,
          label: `${l.name} (${l.code}) - ${l.native_name}`,
        }))
      : [
          { value: "en", label: "English (en)" },
          { value: "ar", label: "Arabic (ar)" },
          { value: "fr", label: "French (fr)" },
        ];

    return {
      title: "Translation Dictionary",
      subtitle: "Manage key-value UI strings across groups and system languages in the shared catalog",
      icon: Globe,
      createLabel: "Add Translation",
      persistenceKey: "landlord_translations",
      exportFileName: "translations",
      auditableType: "Translation",
      serverSide: true,
      listFn: listLandlordTranslations,
      createFn: (payload) =>
        createLandlordTranslation({
          group: String(payload.group || "common").trim(),
          key: String(payload.key || "").trim(),
          language_code: String(payload.language_code || "en").trim().toLowerCase(),
          value: String(payload.value || ""),
        }),
      updateFn: (id, payload) =>
        updateLandlordTranslation(id, {
          group: payload.group !== undefined ? String(payload.group).trim() : undefined,
          key: payload.key !== undefined ? String(payload.key).trim() : undefined,
          value: payload.value !== undefined ? String(payload.value) : undefined,
        }),
      deleteFn: deleteLandlordTranslation,
      validate: (values, isEditing) => {
        const errors: Record<string, string> = {};
        if (!values.group || !String(values.group).trim()) {
          errors.group = "Group domain is required (e.g. 'common', 'nav', 'auth')";
        }
        if (!values.key || !String(values.key).trim()) {
          errors.key = "Translation key is required (e.g. 'save', 'cancel')";
        }
        if (!isEditing && (!values.language_code || !String(values.language_code).trim())) {
          errors.language_code = "Language is required";
        }
        if (
          values.value === undefined ||
          values.value === null ||
          String(values.value).trim().length === 0
        ) {
          errors.value = "Translation value cannot be empty";
        }
        return errors;
      },
      fields: [
        {
          name: "group",
          label: "Group Domain",
          placeholder: "e.g. common, nav, auth, models",
          defaultValue: "common",
          required: true,
          helperText: "Namespace grouping domain strings (e.g. 'common', 'nav', 'auth')",
        },
        {
          name: "key",
          label: "Translation Key",
          placeholder: "e.g. save, cancel, sign_in",
          required: true,
          helperText: "Unique identifier for this string within its group",
        },
        {
          name: "language_code",
          label: "Language",
          type: "select",
          defaultValue: "en",
          required: true,
          disabledOnEdit: true,
          options: langOptions,
          helperText: "Target language for this translation string",
        },
        {
          name: "value",
          label: "Translated Text",
          type: "textarea",
          placeholder: "Enter the translated text string...",
          required: true,
        },
      ],
      columns,
      filters: [
        {
          key: "group",
          label: "Group",
          valueType: "select",
          options: [
            { value: "common", label: "common" },
            { value: "nav", label: "nav" },
            { value: "auth", label: "auth" },
            { value: "models", label: "models" },
            { value: "languages", label: "languages" },
            { value: "translations", label: "translations" },
            { value: "settings", label: "settings" },
          ],
        },
        {
          key: "language_code",
          label: "Language",
          valueType: "select",
          options: langOptions,
        },
      ],
    };
  }, [availableLanguages]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>
        <div className="rounded-lg border border-border/70 bg-background p-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-border/40 last:border-b-0">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!isLandlord) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-center">
        <ShieldAlert className="size-12 text-destructive" />
        <h2 className="text-lg font-semibold">Platform Owner Access Required</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          Translation dictionary management is reserved for platform owners on the landlord portal.
        </p>
        <Button
          onClick={() => {
            window.location.href = getLandlordUrl("/dashboard/translations");
          }}
        >
          Open in Landlord Portal
        </Button>
      </div>
    );
  }

  return <SimpleCRUDPage<TranslationRow> config={config} />;
}
