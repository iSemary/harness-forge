"use client";

import React from "react";
import { Sparkles, ShieldAlert } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { landlordModelsApi, type AIModelRow } from "@/lib/resources";
import { useAuth } from "@/context/auth-context";
import { getLandlordUrl, isLandlordHost } from "@/lib/tenant";

const PROVIDERS = [
  { value: "OpenAI", label: "OpenAI" },
  { value: "Anthropic", label: "Anthropic" },
  { value: "Google", label: "Google" },
  { value: "DeepSeek", label: "DeepSeek" },
  { value: "xAI", label: "xAI" },
  { value: "Meta", label: "Meta" },
  { value: "Mistral", label: "Mistral" },
  { value: "Qwen", label: "Qwen" },
  { value: "Cohere", label: "Cohere" },
  { value: "Amazon", label: "Amazon" },
  { value: "Perplexity", label: "Perplexity" },
  { value: "Moonshot", label: "Moonshot" },
  { value: "Zhipu", label: "Zhipu AI" },
  { value: "MiniMax", label: "MiniMax" },
  { value: "Microsoft", label: "Microsoft" },
  { value: "NVIDIA", label: "NVIDIA" },
];

const config: SimpleCRUDConfig<AIModelRow> = {
  title: "AI Model Catalog",
  subtitle: "Manage global AI model inventory, providers, context limits, and tenant accessibility",
  icon: Sparkles,
  createLabel: "Register Model",
  persistenceKey: "ai_models_catalog",
  auditableType: "AIModel",
  serverSide: true,
  createPermission: "models:manage",
  editPermission: "models:manage",
  deletePermission: "models:manage",
  restorePermission: "models:manage",
  forceDeletePermission: "models:manage",
  importPermission: "models:manage",
  exportPermission: "models:read",
  listFn: landlordModelsApi.list,
  createFn: (payload) => {
    const caps = Array.isArray(payload.capabilities)
      ? payload.capabilities
      : typeof payload.capabilities === "string"
      ? payload.capabilities.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    return landlordModelsApi.create({
      ...payload,
      context_window: Number(payload.context_window) || 128000,
      capabilities: caps.length > 0 ? caps : ["text", "coding", "tools"],
    });
  },
  updateFn: (id, payload) => {
    const caps = Array.isArray(payload.capabilities)
      ? payload.capabilities
      : typeof payload.capabilities === "string"
      ? payload.capabilities.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;
    return landlordModelsApi.update(id, {
      ...payload,
      context_window: payload.context_window !== undefined ? Number(payload.context_window) : undefined,
      capabilities: caps,
    });
  },
  deleteFn: landlordModelsApi.remove,
  restoreFn: landlordModelsApi.restore,
  forceDeleteFn: landlordModelsApi.forceDelete,
  bulkDeleteFn: landlordModelsApi.bulkDelete,
  exportCsvFn: landlordModelsApi.exportCsv,
  importCsvFn: landlordModelsApi.importCsv,
  exportFileName: "ai_models_catalog",
  fields: [
    { name: "name", label: "Model Name", placeholder: "e.g. GPT-4.5 Preview", required: true },
    {
      name: "model_id",
      label: "Model Identifier",
      placeholder: "e.g. gpt-4.5-preview",
      required: true,
      disabledOnEdit: true,
      helperText: "Unique machine identifier used in agent configurations and API calls",
    },
    {
      name: "provider",
      label: "Provider",
      type: "select",
      defaultValue: "OpenAI",
      required: true,
      options: PROVIDERS,
    },
    {
      name: "tier",
      label: "Model Tier",
      type: "select",
      defaultValue: "flagship",
      required: true,
      options: [
        { value: "flagship", label: "Flagship (State of the Art)" },
        { value: "reasoning", label: "Reasoning & Math" },
        { value: "standard", label: "Standard General" },
        { value: "fast", label: "Fast & Lightweight" },
      ],
    },
    {
      name: "context_window",
      label: "Context Window (Tokens)",
      type: "number",
      defaultValue: 128000,
      required: true,
    },
    {
      name: "capabilities",
      label: "Capabilities",
      type: "badge-select",
      defaultValue: ["reasoning", "coding", "tools"],
      placeholder: "Select or add capabilities...",
      searchPlaceholder: "Search capabilities (e.g. reasoning, vision)...",
      helperText: "Select model capabilities as interactive badges with 1-click quick picks or custom tags",
    },
    {
      name: "is_active",
      label: "Active & Available for Tenants",
      type: "switch",
      defaultValue: true,
    },
  ],
  validate: (values) => {
    const errors: Record<string, string> = {};
    if (!String(values.name ?? "").trim()) errors.name = "Model name is required.";
    if (!String(values.model_id ?? "").trim()) errors.model_id = "Model identifier is required.";
    if (!String(values.provider ?? "").trim()) errors.provider = "Provider is required.";
    return errors;
  },
  filters: [
    {
      key: "provider",
      label: "Provider",
      options: PROVIDERS,
    },
    {
      key: "tier",
      label: "Tier",
      options: [
        { value: "flagship", label: "Flagship" },
        { value: "reasoning", label: "Reasoning" },
        { value: "standard", label: "Standard" },
        { value: "fast", label: "Fast" },
      ],
    },
    {
      key: "is_active",
      label: "Status",
      options: [
        { value: "true", label: "Active" },
        { value: "false", label: "Disabled" },
      ],
    },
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
        <div className="flex flex-col">
          <span className="font-medium text-foreground">{row.original.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{row.original.model_id}</span>
        </div>
      ),
    },
    {
      accessorKey: "provider",
      header: "Provider",
      meta: { label: "Provider" },
      cell: ({ row }) => (
        <Badge variant="outline" className="font-semibold text-xs">
          {row.original.provider}
        </Badge>
      ),
    },
    {
      accessorKey: "tier",
      header: "Tier",
      meta: { label: "Tier" },
      cell: ({ row }) => (
        <Badge variant="secondary" className="capitalize text-[10px] h-5">
          {row.original.tier}
        </Badge>
      ),
    },
    {
      accessorKey: "capabilities",
      header: "Capabilities",
      meta: { label: "Capabilities" },
      cell: ({ row }) => {
        const caps = row.original.capabilities || [];
        return (
          <div className="flex flex-wrap gap-1 max-w-[220px]">
            {caps.slice(0, 3).map((c) => (
              <Badge
                key={c}
                variant="outline"
                className="text-[10px] h-4.5 px-1.5 py-0 capitalize text-muted-foreground border-border/80"
              >
                {c.replace(/-/g, " ")}
              </Badge>
            ))}
            {caps.length > 3 && (
              <span className="text-[10px] text-muted-foreground font-mono self-center">
                +{caps.length - 3}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "context_window",
      header: "Context",
      meta: { label: "Context" },
      cell: ({ row }) => {
        const cw = row.original.context_window;
        return (
          <span className="tabular-nums font-mono text-xs text-muted-foreground">
            {cw >= 1000 ? `${Math.round(cw / 1000)}k` : cw} ctx
          </span>
        );
      },
    },
    {
      accessorKey: "is_active",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => (
        <Badge
          variant={row.original.is_active ? "success" : "secondary"}
          className="text-[10px] h-5"
        >
          {row.original.is_active ? "Active" : "Disabled"}
        </Badge>
      ),
    },
    {
      accessorKey: "updated_at",
      header: "Updated",
      meta: { label: "Updated" },
      cell: ({ row }) => <DateTimeCell value={row.original.updated_at} />,
    },
  ] as Array<ColumnDef<AIModelRow>>,
};

export default function AIModelsPage() {
  const { user } = useAuth();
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
          <h2 className="text-lg font-semibold tracking-tight">Access Restricted</h2>
          <p className="text-xs text-muted-foreground">
            AI Model inventory management is exclusively available on the Platform Landlord Portal.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            if (typeof window !== "undefined") {
              window.location.assign(getLandlordUrl("/dashboard/models"));
            }
          }}
        >
          Open Landlord Portal
        </Button>
      </div>
    );
  }

  return <SimpleCRUDPage config={config} />;
}
