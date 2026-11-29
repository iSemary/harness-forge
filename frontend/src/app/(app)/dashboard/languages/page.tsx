"use client";

import React from "react";
import { Languages as LanguagesIcon, ShieldAlert } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { DateTimeCell } from "@/components/date-time-cell";
import {
  createLandlordLanguage,
  deleteLandlordLanguage,
  listLandlordLanguages,
  updateLandlordLanguage,
  type LanguageRow,
} from "@/lib/resources";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { getLandlordUrl, isLandlordHost } from "@/lib/tenant";

function parseBool(val: unknown, fallback = false): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") return val.toLowerCase() === "true" || val === "1";
  if (typeof val === "number") return val === 1;
  return fallback;
}

function LanguageDirectionBadge({ isRtl }: { isRtl: boolean }) {
  const { t } = useI18n();
  return isRtl ? (
    <Badge variant="secondary" size="sm" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] h-5">
      {t("languages.rtl", "RTL")}
    </Badge>
  ) : (
    <Badge variant="outline" size="sm" className="text-[10px] h-5 text-muted-foreground">
      {t("languages.ltr", "LTR")}
    </Badge>
  );
}

function LanguageDefaultBadge({ isDefault }: { isDefault: boolean }) {
  const { t } = useI18n();
  return isDefault ? (
    <Badge variant="default" size="sm" className="bg-primary/90 text-primary-foreground text-[10px] h-5">
      {t("languages.default", "Default")}
    </Badge>
  ) : (
    <span className="text-muted-foreground text-xs font-mono">—</span>
  );
}

function LanguageStatusBadge({ isActive }: { isActive: boolean }) {
  const { t } = useI18n();
  return (
    <Badge
      variant={isActive ? "success" : "secondary"}
      size="sm"
      className="text-[10px] h-5"
    >
      {t(isActive ? "common.active" : "common.inactive", isActive ? "Active" : "Inactive")}
    </Badge>
  );
}

const columns: ColumnDef<LanguageRow>[] = [
  {
    accessorKey: "code",
    header: "Code",
    cell: ({ row }) => (
      <Badge variant="outline" size="sm" className="font-mono text-[10px] h-5 uppercase">
        {row.original.code}
      </Badge>
    ),
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className="font-medium text-foreground">{row.original.name}</span>
    ),
  },
  {
    accessorKey: "native_name",
    header: "Native Name",
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.native_name}</span>
    ),
  },
  {
    accessorKey: "is_rtl",
    header: "Direction",
    cell: ({ row }) => <LanguageDirectionBadge isRtl={row.original.is_rtl} />,
  },
  {
    accessorKey: "is_default",
    header: "Default",
    cell: ({ row }) => <LanguageDefaultBadge isDefault={row.original.is_default} />,
  },
  {
    accessorKey: "is_active",
    header: "Status",
    cell: ({ row }) => <LanguageStatusBadge isActive={row.original.is_active} />,
  },
  {
    accessorKey: "created_at",
    header: "Created",
    cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
  },
];

const config: SimpleCRUDConfig<LanguageRow> = {
  title: "Language Management",
  subtitle: "Manage system languages, right-to-left rules, and defaults in the shared catalog",
  icon: LanguagesIcon,
  createLabel: "Add Language",
  persistenceKey: "landlord_languages",
  exportFileName: "languages",
  auditableType: "Language",
  serverSide: true,
  listFn: listLandlordLanguages,
  createFn: (payload) =>
    createLandlordLanguage({
      code: String(payload.code || "").trim().toLowerCase(),
      name: String(payload.name || "").trim(),
      native_name: String(payload.native_name || "").trim(),
      is_rtl: parseBool(payload.is_rtl, false),
      is_default: parseBool(payload.is_default, false),
      is_active: parseBool(payload.is_active, true),
    }),
  updateFn: (id, payload) =>
    updateLandlordLanguage(id, {
      name: payload.name !== undefined ? String(payload.name).trim() : undefined,
      native_name: payload.native_name !== undefined ? String(payload.native_name).trim() : undefined,
      is_rtl: payload.is_rtl !== undefined ? parseBool(payload.is_rtl, false) : undefined,
      is_default: payload.is_default !== undefined ? parseBool(payload.is_default, false) : undefined,
      is_active: payload.is_active !== undefined ? parseBool(payload.is_active, true) : undefined,
    }),
  deleteFn: deleteLandlordLanguage,
  validate: (values, isEditing) => {
    const errors: Record<string, string> = {};
    if (!isEditing) {
      const code = String(values.code || "").trim();
      if (!code) {
        errors.code = "Language code is required";
      } else if (!/^[a-z]{2,10}(-[a-z0-9]{2,10})?$/i.test(code)) {
        errors.code = "Code must be 2-10 letters (e.g. en, ar, fr, de, es-ES)";
      }
    }
    if (!values.name || !String(values.name).trim()) {
      errors.name = "English name is required";
    }
    if (!values.native_name || !String(values.native_name).trim()) {
      errors.native_name = "Native name is required";
    }
    return errors;
  },
  fields: [
    {
      name: "code",
      label: "Language Code (ISO 639-1)",
      placeholder: "e.g. en, ar, fr, de",
      required: true,
      disabledOnEdit: true,
      helperText: "Unique 2-to-10 letter code identifying the language",
    },
    {
      name: "name",
      label: "Language Name (English)",
      placeholder: "e.g. Arabic, French, German",
      required: true,
    },
    {
      name: "native_name",
      label: "Native Name",
      placeholder: "e.g. العربية, Français, Deutsch",
      required: true,
      helperText: "Displayed to users in the language selection dropdown",
    },
    {
      name: "is_rtl",
      label: "Right-to-Left (RTL)",
      type: "switch",
      defaultValue: false,
      helperText: "Enable for RTL script languages such as Arabic or Hebrew",
    },
    {
      name: "is_default",
      label: "Default Language",
      type: "switch",
      defaultValue: false,
      helperText: "Fallback language when translations are missing",
    },
    {
      name: "is_active",
      label: "Active Status",
      type: "switch",
      defaultValue: true,
      helperText: "Enable to make this language available across tenant workspaces",
    },
  ],
  columns,
  filters: [
    {
      key: "is_active",
      label: "Status",
      valueType: "select",
      options: [
        { value: "true", label: "Active" },
        { value: "false", label: "Inactive" },
      ],
    },
    {
      key: "is_rtl",
      label: "Direction",
      valueType: "select",
      options: [
        { value: "true", label: "RTL" },
        { value: "false", label: "LTR" },
      ],
    },
  ],
};

export default function LanguagesPage() {
  const { user, loading } = useAuth();
  const isLandlord = Boolean(
    user?.is_super_admin ||
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host))
  );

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
          {Array.from({ length: 5 }).map((_, i) => (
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
          Languages management is reserved for platform owners on the landlord portal.
        </p>
        <Button
          onClick={() => {
            window.location.href = getLandlordUrl("/dashboard/languages");
          }}
        >
          Open in Landlord Portal
        </Button>
      </div>
    );
  }

  return <SimpleCRUDPage<LanguageRow> config={config} />;
}
