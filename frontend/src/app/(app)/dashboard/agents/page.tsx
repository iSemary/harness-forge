"use client";

import { Bot } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { agentsApi, type AgentRow } from "@/lib/resources";

const config: SimpleCRUDConfig<AgentRow> = {
  title: "Agents",
  subtitle: "Configure autonomous AI agents, model providers, and system prompts",
  icon: Bot,
  createLabel: "New Agent",
  persistenceKey: "agents",
  auditableType: "Agent",
  serverSide: true,
  createPermission: "agents:create",
  editPermission: "agents:update",
  deletePermission: "agents:delete",
  restorePermission: "agents:delete",
  forceDeletePermission: "agents:delete",
  importPermission: "agents:create",
  exportPermission: "agents:read",
  listFn: agentsApi.list,
  createFn: agentsApi.create,
  updateFn: agentsApi.update,
  deleteFn: agentsApi.remove,
  restoreFn: agentsApi.restore,
  forceDeleteFn: agentsApi.forceDelete,
  bulkDeleteFn: agentsApi.bulkDelete,
  exportCsvFn: agentsApi.exportCsv,
  importCsvFn: agentsApi.importCsv,
  exportFileName: "agents",
  fields: [
    { name: "name", label: "Agent Name", placeholder: "e.g. Code Reviewer", required: true },
    { name: "role", label: "Role", placeholder: "e.g. Security & Quality Auditor", required: true },
    {
      name: "model",
      label: "Model",
      type: "select",
      defaultValue: "gpt-4o",
      required: true,
      options: [
        { value: "gpt-4o", label: "GPT-4o" },
        { value: "claude-3-7-sonnet", label: "Claude 3.7 Sonnet" },
        { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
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
        { value: "draft", label: "Draft" },
        { value: "inactive", label: "Inactive" },
      ],
    },
    { name: "temperature", label: "Temperature", type: "number", defaultValue: 0.2 },
    { name: "system_prompt", label: "System Prompt", type: "textarea", placeholder: "Instructions for this agent..." },
  ],
  validate: (values) => {
    const errors: Record<string, string> = {};
    if (!String(values.name ?? "").trim()) errors.name = "Agent name is required.";
    if (!String(values.role ?? "").trim()) errors.role = "Role is required.";
    return errors;
  },
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "active", label: "Active" },
        { value: "draft", label: "Draft" },
        { value: "inactive", label: "Inactive" },
      ],
    },
    {
      key: "model",
      label: "Model",
      options: [
        { value: "gpt-4o", label: "GPT-4o" },
        { value: "claude-3-7-sonnet", label: "Claude 3.7 Sonnet" },
        { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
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
    { accessorKey: "role", header: "Role", meta: { label: "Role" } },
    {
      accessorKey: "model",
      header: "Model",
      meta: { label: "Model" },
      cell: ({ row }) => (
        <Badge variant="outline" className="h-auto px-2 py-0.5 text-xs font-mono">
          {row.original.model}
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === "active"
              ? "success"
              : row.original.status === "draft"
              ? "warning"
              : "secondary"
          }
          className="h-auto px-2 py-0.5 text-xs capitalize"
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<AgentRow>>,
};

export default function AgentsPage() {
  return <SimpleCRUDPage config={config} />;
}
