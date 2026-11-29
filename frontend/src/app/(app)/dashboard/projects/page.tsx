"use client";

import { FolderGit2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { useI18n } from "@/context/i18n-context";
import { projectsApi, type ProjectRow } from "@/lib/resources";

function ProjectEnvironmentBadge({ value }: { value: string }) {
  const { t } = useI18n();
  return (
    <Badge variant="outline" className="text-[10px] h-5 px-1.5 capitalize">
      {t(`common.${value}`, value)}
    </Badge>
  );
}

function ProjectStatusBadge({ value }: { value: string }) {
  const { t } = useI18n();
  return (
    <Badge
      variant={
        value === "active"
          ? "success"
          : value === "paused"
          ? "warning"
          : "secondary"
      }
      className="text-[10px] h-5 px-1.5 capitalize"
    >
      {t(`common.${value}`, value)}
    </Badge>
  );
}

const config: SimpleCRUDConfig<ProjectRow> = {
  title: "Projects",
  subtitle: "Manage AI agent repositories, environments, and workspace scopes",
  icon: FolderGit2,
  createLabel: "New Project",
  persistenceKey: "projects",
  auditableType: "Project",
  serverSide: true,
  createPermission: "projects:create",
  editPermission: "projects:update",
  deletePermission: "projects:delete",
  restorePermission: "projects:delete",
  forceDeletePermission: "projects:delete",
  importPermission: "projects:create",
  exportPermission: "projects:read",
  listFn: projectsApi.list,
  createFn: projectsApi.create,
  updateFn: projectsApi.update,
  deleteFn: projectsApi.remove,
  restoreFn: projectsApi.restore,
  forceDeleteFn: projectsApi.forceDelete,
  bulkDeleteFn: projectsApi.bulkDelete,
  exportCsvFn: projectsApi.exportCsv,
  importCsvFn: projectsApi.importCsv,
  exportFileName: "projects",
  fields: [
    { name: "name", label: "Project Name", placeholder: "e.g. Support Triage Bot", required: true },
    { name: "slug", label: "Slug", placeholder: "e.g. support-triage", required: true },
    {
      name: "environment",
      label: "Environment",
      type: "select",
      defaultValue: "development",
      required: true,
      options: [
        { value: "development", label: "Development" },
        { value: "staging", label: "Staging" },
        { value: "production", label: "Production" },
      ],
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      defaultValue: "active",
      required: true,
      options: [
        { value: "active", label: "Active" },
        { value: "paused", label: "Paused" },
        { value: "archived", label: "Archived" },
      ],
    },
    { name: "repo_url", label: "Repository URL", type: "url", placeholder: "https://github.com/org/repo" },
    { name: "description", label: "Description", type: "textarea", placeholder: "Brief summary of this project" },
  ],
  validate: (values) => {
    const errors: Record<string, string> = {};
    if (!String(values.name ?? "").trim()) errors.name = "Project name is required.";
    if (!String(values.slug ?? "").trim()) errors.slug = "Slug is required.";
    return errors;
  },
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "active", label: "Active" },
        { value: "paused", label: "Paused" },
        { value: "archived", label: "Archived" },
      ],
    },
    {
      key: "environment",
      label: "Environment",
      options: [
        { value: "development", label: "Development" },
        { value: "staging", label: "Staging" },
        { value: "production", label: "Production" },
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
    { accessorKey: "name", header: "Name", meta: { label: "Name" } },
    {
      accessorKey: "slug",
      header: "Slug",
      meta: { label: "Slug" },
      cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">{row.original.slug}</span>,
    },
    {
      accessorKey: "environment",
      header: "Environment",
      meta: { label: "Environment" },
      cell: ({ row }) => <ProjectEnvironmentBadge value={row.original.environment} />,
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => <ProjectStatusBadge value={row.original.status} />,
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<ProjectRow>>,
};

export default function ProjectsPage() {
  return <SimpleCRUDPage config={config} />;
}
