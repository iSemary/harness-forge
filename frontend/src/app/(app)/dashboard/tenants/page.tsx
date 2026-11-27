"use client";

import { Building2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { tenantsApi, type TenantRow } from "@/lib/resources";

const config: SimpleCRUDConfig<TenantRow> = {
  title: "Tenants",
  subtitle: "Manage multi-tenant workspaces, plans, and isolation status",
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
  exportFileName: "tenants",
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
      header: "Slug",
      meta: { label: "Slug" },
      cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">@{row.original.slug}</span>,
    },
    {
      accessorKey: "plan",
      header: "Plan",
      meta: { label: "Plan" },
      cell: ({ row }) => (
        <Badge variant="outline" className="h-auto px-2 py-0.5 text-xs capitalize">
          {row.original.plan}
        </Badge>
      ),
    },
    {
      accessorKey: "is_active",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => (
        <Badge
          variant={row.original.is_active ? "success" : "secondary"}
          className="h-auto px-2 py-0.5 text-xs"
        >
          {row.original.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<TenantRow>>,
};

export default function TenantsPage() {
  return <SimpleCRUDPage config={config} />;
}
