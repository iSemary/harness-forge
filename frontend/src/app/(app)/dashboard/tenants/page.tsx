"use client";

import { Building2, ExternalLink, ShieldAlert } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { tenantsApi, type TenantRow } from "@/lib/resources";
import { useAuth } from "@/context/auth-context";
import { getTenantRedirectUrl, getLandlordUrl, isLandlordHost } from "@/lib/tenant";

import { useI18n } from "@/context/i18n-context";

function TenantPlanBadge({ plan }: { plan: string }) {
  const { t } = useI18n();
  return (
    <Badge variant="outline" size="sm" className="capitalize text-[10px] h-5">
      {t(`common.${plan}`, plan)}
    </Badge>
  );
}

function TenantStatusBadge({ isActive }: { isActive: boolean }) {
  const { t } = useI18n();
  return (
    <Badge
      variant={isActive ? "success" : "secondary"}
      size="sm"
      className="text-[10px] h-5"
    >
      {t(isActive ? "common.active" : "common.suspended", isActive ? "Active" : "Suspended")}
    </Badge>
  );
}

function TenantRowAction({ row }: { row: TenantRow }) {
  const { t } = useI18n();
  return (
    <a
      href={getTenantRedirectUrl(row.slug)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
      title="Open Workspace in new tab"
    >
      <ExternalLink className="size-3.5" />
      <span>{t("common.launch", "Launch")}</span>
    </a>
  );
}

const config: SimpleCRUDConfig<TenantRow> = {
  title: "Tenants Fleet",
  subtitle: "Manage multi-tenant workspaces, isolation domains, subscription tiers, and fleet access",
  icon: Building2,
  createLabel: "New Tenant",
  persistenceKey: "tenants",
  auditableType: "Tenant",
  serverSide: true,
  createPermission: "tenants:manage",
  editPermission: "tenants:manage",
  deletePermission: "tenants:manage",
  restorePermission: "tenants:manage",
  forceDeletePermission: "tenants:manage",
  exportPermission: "tenants:read",
  listFn: tenantsApi.list,
  createFn: tenantsApi.create,
  updateFn: tenantsApi.update,
  deleteFn: tenantsApi.remove,
  restoreFn: tenantsApi.restore,
  forceDeleteFn: tenantsApi.forceDelete,
  bulkDeleteFn: tenantsApi.bulkDelete,
  exportCsvFn: tenantsApi.exportCsv,
  exportFileName: "tenants_fleet",
  fields: [
    { name: "name", label: "Organization Name", placeholder: "e.g. Acme Robotics", required: true },
    { name: "slug", label: "Subdomain Slug", placeholder: "e.g. acme", required: true, disabledOnEdit: true },
    {
      name: "plan",
      label: "Plan",
      type: "select",
      defaultValue: "starter",
      required: true,
      options: [
        { value: "starter", label: "Starter" },
        { value: "pro", label: "Pro" },
        { value: "enterprise", label: "Enterprise" },
      ],
    },
    { name: "is_active", label: "Active Workspace", type: "switch", defaultValue: true },
  ],
  validate: (values) => {
    const errors: Record<string, string> = {};
    if (!String(values.name ?? "").trim()) errors.name = "Organization name is required.";
    if (!String(values.slug ?? "").trim()) errors.slug = "Subdomain slug is required.";
    return errors;
  },
  filters: [
    {
      key: "plan",
      label: "Plan",
      options: [
        { value: "starter", label: "Starter" },
        { value: "pro", label: "Pro" },
        { value: "enterprise", label: "Enterprise" },
      ],
    },
    {
      key: "is_active",
      label: "Status",
      options: [
        { value: "true", label: "Active" },
        { value: "false", label: "Suspended" },
      ],
    },
    { key: "date_from", label: "Date from", valueType: "date" },
    { key: "date_to", label: "Date to", valueType: "date" },
  ],
  columns: [
    {
      accessorKey: "uuid",
      header: "ID",
      meta: { label: "ID", copyable: true },
      cell: ({ row }) => <CopyableId value={row.original.uuid.slice(0, 8)} copyValue={row.original.uuid} />,
    },
    { accessorKey: "name", header: "Organization", meta: { label: "Organization" } },
    {
      accessorKey: "slug",
      header: "Subdomain",
      meta: { label: "Subdomain" },
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.original.slug}.harness-forge.test
        </span>
      ),
    },
    {
      accessorKey: "plan",
      header: "Plan",
      meta: { label: "Plan" },
      cell: ({ row }) => <TenantPlanBadge plan={row.original.plan} />,
    },
    {
      accessorKey: "is_active",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => <TenantStatusBadge isActive={row.original.is_active} />,
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<TenantRow>>,
  rowActions: (row) => <TenantRowAction row={row} />,
};

export default function TenantsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const isLandlord =
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host));

  if (!isLandlord && !user?.is_super_admin) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
        <div className="size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <ShieldAlert className="size-6" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h2 className="text-lg font-semibold tracking-tight">
            {t("common.access_restricted", "Access Restricted")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t(
              "tenants.access_restricted_desc",
              "Tenant fleet administration is exclusively managed from the Platform Landlord Portal by authorized platform administrators."
            )}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            if (typeof window !== "undefined") {
              window.location.assign(getLandlordUrl("/dashboard/tenants"));
            }
          }}
        >
          {t("common.open_landlord_portal", "Open Landlord Portal")}
        </Button>
      </div>
    );
  }

  return <SimpleCRUDPage config={config} />;
}
