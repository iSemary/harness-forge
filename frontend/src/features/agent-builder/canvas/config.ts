"use client";

import type { ComponentType } from "react";
import { Bot, Database, Flag, GitBranch, Play, Wrench } from "lucide-react";
import type { BuilderNodeType } from "../types";

/** Palette entry for the Add Node dropdown. */
export interface NodePaletteItem {
  type: BuilderNodeType;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export const NODE_PALETTE: NodePaletteItem[] = [
  { type: "trigger", label: "Trigger / Start", icon: Play },
  { type: "llm", label: "LLM / Agent", icon: Bot },
  { type: "knowledge_base", label: "Knowledge Base (RAG)", icon: Database },
  { type: "condition", label: "Condition / Router", icon: GitBranch },
  { type: "tool", label: "Tool / HTTP Action", icon: Wrench },
  { type: "output", label: "Output / End", icon: Flag },
];

export interface ConnectorPaletteItem {
  provider: string;
  label: string;
  method: "GET" | "POST";
  url: string;
}

export const CONNECTOR_PALETTE: ConnectorPaletteItem[] = [
  {
    provider: "slack",
    label: "Slack",
    method: "POST",
    url: "https://slack.com/api/chat.postMessage",
  },
  {
    provider: "google_calendar",
    label: "Google Calendar",
    method: "POST",
    url: "https://www.googleapis.com/calendar/v3/calendars/primary/events",
  },
  {
    provider: "github",
    label: "GitHub",
    method: "POST",
    url: "https://api.github.com/repos/owner/repo/issues",
  },
  {
    provider: "discord",
    label: "Discord",
    method: "POST",
    url: "https://discord.com/api/webhooks/...",
  },
  {
    provider: "gitlab",
    label: "GitLab",
    method: "POST",
    url: "https://gitlab.com/api/v4/projects",
  },
];

/**
 * Declarative schema for one inspector field. The inspector renders every
 * field from this schema — no per-node-type JSX anywhere.
 */
export type InspectorFieldKind = "text" | "number" | "select" | "textarea";

export interface InspectorFieldOption {
  value: string;
  label: string;
}

export interface InspectorFieldDef {
  key: string;
  label: string;
  kind: InspectorFieldKind;
  /** Static select options. Ignored when `modelOptions` is true. */
  options?: InspectorFieldOption[];
  /** Take select options from the `models` prop (llm.model) instead. */
  modelOptions?: boolean;
  defaultValue?: string | number;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  /** Render a number field with parseInt (topK) instead of parseFloat. */
  integer?: boolean;
  /** Fallback value when a number field is cleared / unparseable. */
  numberFallback?: number;
  /** Render the text value in a monospace font (URLs, match values). */
  mono?: boolean;
  /** Extra class for select items (llm.model uses text-xs). */
  selectItemClassName?: string;
}

/** The label field is common to every node type. */
export const COMMON_LABEL_FIELD: InspectorFieldDef = {
  key: "label",
  label: "Label",
  kind: "text",
};

export const INSPECTOR_FIELDS: Record<BuilderNodeType, InspectorFieldDef[]> = {
  trigger: [
    {
      key: "triggerType",
      label: "Trigger Channel",
      kind: "select",
      defaultValue: "chat",
      options: [
        { value: "chat", label: "User Chat" },
        { value: "webhook", label: "Webhook" },
        { value: "schedule", label: "Schedule" },
      ],
    },
  ],
  llm: [
    {
      key: "model",
      label: "Model",
      kind: "select",
      modelOptions: true,
      defaultValue: "gpt-4o",
      selectItemClassName: "text-xs",
    },
    {
      key: "temperature",
      label: "Temperature",
      kind: "number",
      defaultValue: 0.2,
      min: 0,
      max: 2,
      step: 0.1,
      numberFallback: 0,
    },
    {
      key: "systemPrompt",
      label: "System Prompt",
      kind: "textarea",
      rows: 4,
    },
  ],
  knowledge_base: [
    {
      key: "ragPolicy",
      label: "RAG Policy",
      kind: "select",
      defaultValue: "auto",
      options: [
        { value: "auto", label: "Auto (SmartRAGGate)" },
        { value: "always", label: "Always Retrieve" },
        { value: "off", label: "Off" },
      ],
    },
    {
      key: "topK",
      label: "Top-K Chunks",
      kind: "number",
      defaultValue: 5,
      min: 1,
      max: 20,
      integer: true,
      numberFallback: 5,
    },
  ],
  condition: [
    {
      key: "operator",
      label: "Operator",
      kind: "select",
      defaultValue: "contains",
      options: [
        { value: "contains", label: "Contains text" },
        { value: "regex", label: "Matches regex" },
        { value: "length_gt", label: "Length greater than" },
      ],
    },
    { key: "value", label: "Match Value", kind: "text", mono: true },
  ],
  tool: [
    {
      key: "method",
      label: "HTTP Method",
      kind: "select",
      defaultValue: "POST",
      options: [
        { value: "GET", label: "GET" },
        { value: "POST", label: "POST" },
        { value: "PUT", label: "PUT" },
      ],
    },
    { key: "url", label: "Endpoint URL", kind: "text", mono: true },
  ],
  output: [
    {
      key: "format",
      label: "Output Format",
      kind: "select",
      defaultValue: "markdown",
      options: [
        { value: "markdown", label: "Markdown" },
        { value: "json", label: "JSON" },
        { value: "text", label: "Plain Text" },
      ],
    },
  ],
};
