"use client";

import Link from "next/link";
import { ArrowRight, Bot, Database, ExternalLink } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { agentsApi, listAIModels, getAIModel, type AgentRow } from "@/lib/resources";
import { useI18n } from "@/context/i18n-context";

function AgentStatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const variant =
    status === "active" ? "success" : status === "draft" ? "warning" : "secondary";
  return (
    <Badge variant={variant} size="sm" className="text-[10px] h-5 capitalize">
      {t(`common.${status}`, status)}
    </Badge>
  );
}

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
  rowActions: (item) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            asChild
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Open Agent Studio"
          >
            <Link href={`/dashboard/agents/${item.uuid}`}>
              <ExternalLink className="size-3.5 text-blue-600 dark:text-blue-400" />
            </Link>
          </Button>
        }
      />
      <TooltipContent>Open Agent Studio</TooltipContent>
    </Tooltip>
  ),
  fields: [
    { name: "name", label: "Agent Name", placeholder: "e.g. Code Reviewer", required: true },
    { name: "role", label: "Role", placeholder: "e.g. Security & Quality Auditor", required: true },
    {
      name: "model",
      label: "Model",
      type: "async-select",
      defaultValue: "gpt-4.1",
      required: true,
      placeholder: "Select AI Model...",
      searchPlaceholder: "Search 90+ models (OpenAI, Anthropic, Google, DeepSeek...)...",
      fetchOptions: async ({ page, perPage, search }) => {
        const res = await listAIModels({ page, per_page: perPage, search });
        return {
          items: res.data,
          total: res.meta.total,
          page: res.meta.current_page,
          per_page: res.meta.per_page,
          total_pages: res.meta.last_page,
        };
      },
      resolveOption: async (val: string) => {
        try {
          const m = await getAIModel(val);
          if (!m) return { value: val, label: val };
          return {
            value: m.model_id,
            label: m.name,
            description: `${m.context_window >= 1000 ? Math.round(m.context_window / 1000) + "k" : m.context_window} ctx • ${m.capabilities.join(", ")}`,
            badge: m.provider,
          };
        } catch {
          return { value: val, label: val };
        }
      },
      getOptionValue: (m: any) => m.model_id,
      getOptionLabel: (m: any) => m.name,
      getOptionDescription: (m: any) =>
        m.context_window
          ? `${m.context_window >= 1000 ? Math.round(m.context_window / 1000) + "k" : m.context_window} ctx • ${m.capabilities?.join(", ") ?? ""}`
          : undefined,
      getOptionBadge: (m: any) => m.provider,
      pageSize: 10,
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
      valueType: "async-select",
      placeholder: "All Models",
      searchPlaceholder: "Search models...",
      fetchOptions: async ({ page, perPage, search }) => {
        const res = await listAIModels({ page, per_page: perPage, search });
        return {
          items: res.data,
          total: res.meta.total,
          page: res.meta.current_page,
          per_page: res.meta.per_page,
          total_pages: res.meta.last_page,
        };
      },
      resolveOption: async (val: string) => {
        try {
          const m = await getAIModel(val);
          if (!m) return { value: val, label: val };
          return {
            value: m.model_id,
            label: m.name,
            badge: m.provider,
          };
        } catch {
          return { value: val, label: val };
        }
      },
      getOptionValue: (m: any) => m.model_id,
      getOptionLabel: (m: any) => m.name,
      getOptionBadge: (m: any) => m.provider,
      pageSize: 10,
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
    {
      accessorKey: "name",
      header: "Name",
      meta: { label: "Name" },
      cell: ({ row }) => (
        <Link
          href={`/dashboard/agents/${row.original.uuid}`}
          className="font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-1.5 transition-colors"
        >
          <span>{row.original.name}</span>
          <ArrowRight className="size-3.5 text-blue-600 dark:text-blue-400 shrink-0 rtl:rotate-180" />
        </Link>
      ),
    },
    { accessorKey: "role", header: "Role", meta: { label: "Role" } },
    {
      id: "knowledge_base",
      header: "Knowledge Base",
      meta: { label: "Knowledge Base" },
      cell: ({ row }) => (
        <Button
          asChild
          variant="ghost"
          size="xs"
          className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <Link href={`/dashboard/agents/${row.original.uuid}?tab=knowledge-base`}>
            <Database className="size-3 me-1 text-zinc-500" />
            <span>Manage KB</span>
          </Link>
        </Button>
      ),
    },
    {
      accessorKey: "model",
      header: "Model",
      meta: { label: "Model" },
      cell: ({ row }) => (
        <Badge variant="outline" size="sm" className="font-mono text-[10px] h-5">
          {row.original.model}
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => <AgentStatusBadge status={row.original.status} />,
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
