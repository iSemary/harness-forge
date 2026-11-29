"use client";

import { PlaySquare } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { executionsApi, type ExecutionRow } from "@/lib/resources";
import { useI18n } from "@/context/i18n-context";

function ExecutionTriggerBadge({ trigger }: { trigger: string }) {
  const { t } = useI18n();
  return (
    <Badge variant="outline" size="sm" className="text-[10px] h-5 capitalize">
      {t(`common.${trigger}`, trigger)}
    </Badge>
  );
}

function ExecutionStatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const variant =
    status === "completed"
      ? "success"
      : status === "failed"
      ? "destructive"
      : status === "running"
      ? "warning"
      : "secondary";
  return (
    <Badge variant={variant} size="sm" className="text-[10px] h-5 capitalize">
      {t(`common.${status}`, status)}
    </Badge>
  );
}

const config: SimpleCRUDConfig<ExecutionRow> = {
  title: "Executions",
  subtitle: "Inspect agent run telemetry, token consumption, and execution outcomes",
  icon: PlaySquare,
  createLabel: "Run Execution",
  persistenceKey: "executions",
  auditableType: "Execution",
  serverSide: true,
  createPermission: "executions:run",
  editPermission: "executions:review",
  deletePermission: "executions:review",
  restorePermission: "executions:review",
  forceDeletePermission: "executions:review",
  exportPermission: "executions:read",
  listFn: executionsApi.list,
  createFn: executionsApi.create,
  updateFn: executionsApi.update,
  deleteFn: executionsApi.remove,
  restoreFn: executionsApi.restore,
  forceDeleteFn: executionsApi.forceDelete,
  bulkDeleteFn: executionsApi.bulkDelete,
  exportCsvFn: executionsApi.exportCsv,
  exportFileName: "executions",
  fields: [
    { name: "run_code", label: "Run Code", placeholder: "e.g. RUN-2026-009", required: true },
    {
      name: "trigger_type",
      label: "Trigger",
      type: "select",
      defaultValue: "manual",
      required: true,
      options: [
        { value: "manual", label: "Manual" },
        { value: "api", label: "API" },
        { value: "schedule", label: "Schedule" },
        { value: "webhook", label: "Webhook" },
        { value: "playground", label: "Playground" },
      ],
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      defaultValue: "queued",
      required: true,
      options: [
        { value: "queued", label: "Queued" },
        { value: "running", label: "Running" },
        { value: "completed", label: "Completed" },
        { value: "failed", label: "Failed" },
      ],
    },
    { name: "tokens_used", label: "Tokens Used", type: "number", defaultValue: 0 },
    { name: "duration_ms", label: "Duration (ms)", type: "number", defaultValue: 0 },
    { name: "summary", label: "Summary", type: "textarea", placeholder: "Execution summary or notes" },
  ],
  validate: (values) => {
    const errors: Record<string, string> = {};
    if (!String(values.run_code ?? "").trim()) errors.run_code = "Run code is required.";
    return errors;
  },
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "completed", label: "Completed" },
        { value: "running", label: "Running" },
        { value: "queued", label: "Queued" },
        { value: "failed", label: "Failed" },
      ],
    },
    {
      key: "trigger_type",
      label: "Trigger",
      options: [
        { value: "manual", label: "Manual" },
        { value: "api", label: "API" },
        { value: "schedule", label: "Schedule" },
        { value: "webhook", label: "Webhook" },
        { value: "playground", label: "Playground" },
      ],
    },
    { key: "date_from", label: "Date from", valueType: "date" },
    { key: "date_to", label: "Date to", valueType: "date" },
  ],
  columns: [
    {
      accessorKey: "run_code",
      header: "Run Code",
      meta: { label: "Run Code", copyable: true },
      cell: ({ row }) => <CopyableId value={row.original.run_code} />,
    },
    {
      accessorKey: "trigger_type",
      header: "Trigger",
      meta: { label: "Trigger" },
      cell: ({ row }) => <ExecutionTriggerBadge trigger={row.original.trigger_type} />,
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => <ExecutionStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "tokens_used",
      header: "Tokens",
      meta: { label: "Tokens" },
      cell: ({ row }) => <span className="tabular-nums">{row.original.tokens_used.toLocaleString()}</span>,
    },
    {
      accessorKey: "duration_ms",
      header: "Duration",
      meta: { label: "Duration" },
      cell: ({ row }) => <span className="tabular-nums">{row.original.duration_ms.toLocaleString()} ms</span>,
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<ExecutionRow>>,
};

export default function ExecutionsPage() {
  return <SimpleCRUDPage config={config} />;
}
