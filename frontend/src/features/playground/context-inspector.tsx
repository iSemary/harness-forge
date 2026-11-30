"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Key,
  Layers,
  Save,
  Sliders,
  Sparkles,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/context/i18n-context";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import type { CitationItem, PlaygroundMessage, RAGDecisionMeta } from "./types";

interface ContextInspectorProps {
  agentId: string;
  systemPrompt: string;
  onSystemPromptChange: (val: string) => void;
  model: string;
  onModelChange: (val: string) => void;
  temperature: number;
  onTemperatureChange: (val: number) => void;
  maxTokens: number;
  onMaxTokensChange: (val: number) => void;
  ragMode: "auto" | "always" | "off";
  onRagModeChange: (val: "auto" | "always" | "off") => void;
  topK: number;
  onTopKChange: (val: number) => void;
  hybridAlpha: number;
  onHybridAlphaChange: (val: number) => void;
  byokKey: string;
  onByokKeyChange: (val: string) => void;
  latestRAGDecision: RAGDecisionMeta | null;
  latestCitations: CitationItem[];
  latestAssembledPrompt: Array<{ role: string; content: string }> | null;
  latestMessage: PlaygroundMessage | null;
  latestExecutionCode: string | null;
  onSaveToAgent: () => Promise<void>;
  savingOverrides: boolean;
  highlightedCitationIndex?: number | null;
}

const AVAILABLE_MODELS = [
  { id: "gpt-4o", name: "GPT-4o (OpenAI)", provider: "openai" },
  { id: "gpt-4o-mini", name: "GPT-4o Mini (OpenAI)", provider: "openai" },
  { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet (Anthropic)", provider: "anthropic" },
  { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro (Google)", provider: "google" },
  { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash (Google)", provider: "google" },
];

export function ContextInspector({
  agentId,
  systemPrompt,
  onSystemPromptChange,
  model,
  onModelChange,
  temperature,
  onTemperatureChange,
  maxTokens,
  onMaxTokensChange,
  ragMode,
  onRagModeChange,
  topK,
  onTopKChange,
  hybridAlpha,
  onHybridAlphaChange,
  byokKey,
  onByokKeyChange,
  latestRAGDecision,
  latestCitations,
  latestAssembledPrompt,
  latestMessage,
  latestExecutionCode,
  onSaveToAgent,
  savingOverrides,
  highlightedCitationIndex,
}: ContextInspectorProps) {
  const { t } = useI18n();
  const { hasPermission } = usePermissions();
  const canUpdateAgent = hasPermission("agents:update");

  const [activeTab, setActiveTab] = useState<"context" | "prompt" | "telemetry">("context");
  const [expandedChunks, setExpandedChunks] = useState<Record<number, boolean>>({});

  const toggleChunk = (idx: number) => {
    setExpandedChunks((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="w-84 lg:w-96 border-s border-border flex flex-col h-full bg-card/40 select-none overflow-hidden">
      {/* Tab bar header */}
      <div className="p-2 border-b border-border bg-card/60">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as any)}
          className="w-full"
        >
          <TabsList className="grid grid-cols-3 w-full h-8 bg-zinc-100 dark:bg-zinc-900 border border-border p-0.5 rounded-lg">
            <TabsTrigger value="context" className="text-[11px] font-medium gap-1 px-1">
              <Database className="size-3" />
              <span>{t("playground.tab_rag", "Context / RAG")}</span>
            </TabsTrigger>
            <TabsTrigger value="prompt" className="text-[11px] font-medium gap-1 px-1">
              <Sliders className="size-3" />
              <span>{t("playground.tab_model", "Prompt & Model")}</span>
            </TabsTrigger>
            <TabsTrigger value="telemetry" className="text-[11px] font-medium gap-1 px-1">
              <Activity className="size-3" />
              <span>{t("playground.tab_telemetry", "Telemetry")}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Tab Panels */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: CONTEXT & RAG */}
        {activeTab === "context" && (
          <div className="space-y-4">
            {/* RAG Gating Decision Banner */}
            <div
              className={cn(
                "p-3 rounded-xl border transition-colors shadow-2xs",
                latestRAGDecision?.triggered
                  ? "bg-emerald-500/5 border-emerald-500/20 text-foreground"
                  : "bg-zinc-50 dark:bg-zinc-900/50 border-border text-muted-foreground"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold flex items-center gap-1.5">
                  <Database className="size-3.5 text-primary" />
                  {t("playground.rag_gating", "RAG Gating Decision")}
                </span>
                <Badge
                  variant={latestRAGDecision?.triggered ? "success" : "secondary"}
                  size="sm"
                  className="text-[9px] h-4 font-medium uppercase"
                >
                  {latestRAGDecision?.triggered ? t("playground.applied", "Applied") : t("playground.skipped", "Skipped")}
                </Badge>
              </div>

              <p className="text-xs text-foreground mt-1.5 leading-snug">
                {latestRAGDecision?.reason || t("playground.no_rag_turn", "No turn executed yet.")}
              </p>

              {latestRAGDecision && (
                <div className="flex items-center gap-3 mt-2 pt-2 border-t border-border/40 text-[10px] text-muted-foreground tabular-nums">
                  <span>
                    {t("playground.chunks", "Chunks")}: {latestRAGDecision.chunks_used}
                  </span>
                  {latestRAGDecision.max_similarity !== null &&
                    latestRAGDecision.max_similarity !== undefined && (
                      <span>
                        {t("playground.max_sim", "Max Sim")}:{" "}
                        {(latestRAGDecision.max_similarity * 100).toFixed(1)}%
                      </span>
                    )}
                  <span>{Math.round(latestRAGDecision.latency_ms)}ms</span>
                </div>
              )}
            </div>

            {/* Retrieved Citations / Chunks List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  {t("playground.retrieved_sources", "Retrieved Knowledge Sources")}
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {latestCitations.length} {t("playground.sources", "sources")}
                </span>
              </div>

              {latestCitations.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                  <FileText className="size-6 mx-auto mb-1.5 text-zinc-300 dark:text-zinc-700" />
                  <p>{t("playground.no_chunks_turn", "No chunks retrieved for the current turn.")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {latestCitations.map((chunk) => {
                    const isExpanded = !!expandedChunks[chunk.citation_index];
                    const isHighlighted = highlightedCitationIndex === chunk.citation_index;

                    return (
                      <div
                        key={chunk.citation_index}
                        className={cn(
                          "rounded-xl border p-2.5 transition-all text-xs bg-card shadow-2xs",
                          isHighlighted
                            ? "ring-2 ring-primary border-primary bg-primary/5"
                            : "border-border"
                        )}
                      >
                        <div
                          onClick={() => toggleChunk(chunk.citation_index)}
                          className="flex items-center justify-between gap-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Badge
                              variant="outline"
                              size="sm"
                              className="text-[10px] h-4 px-1 font-mono font-bold bg-primary/10 text-primary border-primary/20 shrink-0"
                            >
                              [{chunk.citation_index}]
                            </Badge>
                            <span className="font-medium text-foreground truncate">
                              {chunk.file_name}
                            </span>
                            {chunk.page && (
                              <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                                (p. {chunk.page})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {chunk.dense_similarity !== null &&
                              chunk.dense_similarity !== undefined && (
                                <Badge
                                  variant="secondary"
                                  size="sm"
                                  className="text-[9px] h-4 px-1 tabular-nums font-mono"
                                >
                                  {(chunk.dense_similarity * 100).toFixed(0)}% sim
                                </Badge>
                              )}
                            {isExpanded ? (
                              <ChevronDown className="size-3.5 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="size-3.5 text-muted-foreground" />
                            )}
                          </div>
                        </div>

                        {/* Chunk Content Preview */}
                        {isExpanded && chunk.content && (
                          <div className="mt-2 pt-2 border-t border-border text-[11px] font-mono leading-relaxed text-muted-foreground bg-zinc-50 dark:bg-zinc-900/60 p-2 rounded-lg select-text break-words">
                            {chunk.content}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RAG Settings Controls */}
            <div className="p-3 rounded-xl border border-border bg-card space-y-3 shadow-2xs">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Sliders className="size-3.5 text-muted-foreground" />
                {t("playground.rag_controls", "Session RAG Controls")}
              </span>

              {/* RAG Mode */}
              <div className="space-y-1">
                <Label className="text-[11px]">{t("playground.rag_mode", "RAG Gating Mode")}</Label>
                <Select
                  value={ragMode}
                  onValueChange={(v) => {
                    if (v) onRagModeChange(v as "auto" | "always" | "off");
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">
                      {t("playground.mode_auto", "Auto (Smart Gating - Recommended)")}
                    </SelectItem>
                    <SelectItem value="always">
                      {t("playground.mode_always", "Always Injected (Every Turn)")}
                    </SelectItem>
                    <SelectItem value="off">
                      {t("playground.mode_off", "Off (Skip Knowledge Base)")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Top-K */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <Label className="text-[11px]">{t("playground.top_k", "Max Chunks (Top-K)")}</Label>
                  <span className="tabular-nums font-mono text-muted-foreground">{topK}</span>
                </div>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={topK}
                  onChange={(e) => onTopKChange(parseInt(e.target.value, 10) || 5)}
                  className="h-8 text-xs tabular-nums"
                />
              </div>

              {/* Hybrid Alpha */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <Label className="text-[11px]">{t("playground.hybrid_alpha", "Hybrid Alpha")}</Label>
                  <span className="tabular-nums font-mono text-muted-foreground">
                    {hybridAlpha.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  value={hybridAlpha}
                  onChange={(e) => onHybridAlphaChange(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-primary"
                />
                <div className="flex justify-between text-[9px] text-muted-foreground">
                  <span>0.0 (Keywords)</span>
                  <span>1.0 (Vector)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PROMPT & MODEL */}
        {activeTab === "prompt" && (
          <div className="space-y-4">
            {/* Model Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t("playground.model", "LLM Model")}</Label>
              <Select
                value={model}
                onValueChange={(v) => {
                  if (v) onModelChange(v);
                }}
              >
                <SelectTrigger className="h-8 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_MODELS.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Temperature Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-xs font-semibold">{t("playground.temp", "Temperature")}</Label>
                <span className="tabular-nums font-mono font-medium text-foreground">
                  {temperature.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.0}
                max={1.5}
                step={0.05}
                value={temperature}
                onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <div className="flex justify-between text-[9px] text-muted-foreground">
                <span>0.0 (Strict / Deterministic)</span>
                <span>1.5 (Creative)</span>
              </div>
            </div>

            {/* Max Output Tokens */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-xs font-semibold">
                  {t("playground.max_tokens", "Max Tokens")}
                </Label>
                <span className="tabular-nums font-mono font-medium text-foreground">
                  {maxTokens}
                </span>
              </div>
              <Input
                type="number"
                min={128}
                max={8192}
                step={128}
                value={maxTokens}
                onChange={(e) => onMaxTokensChange(parseInt(e.target.value, 10) || 1500)}
                className="h-8 text-xs tabular-nums"
              />
            </div>

            {/* System Prompt Editor */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">
                  {t("playground.system_prompt", "Draft System Prompt")}
                </Label>
              </div>
              <Textarea
                value={systemPrompt}
                onChange={(e) => onSystemPromptChange(e.target.value)}
                placeholder={t(
                  "playground.system_prompt_placeholder",
                  "Enter system instructions for the agent..."
                )}
                rows={6}
                className="text-xs font-mono resize-y rounded-xl border-border bg-background focus-visible:ring-1 focus-visible:ring-primary leading-relaxed select-text shadow-2xs"
              />
            </div>

            {/* Session BYOK API Key Input */}
            <div className="p-3 rounded-xl border border-border bg-card space-y-2 shadow-2xs">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <Key className="size-3.5 text-muted-foreground" />
                  {t("playground.byok_key", "Session BYOK API Key")}
                </Label>
                <Badge variant="outline" size="sm" className="text-[9px] h-4">
                  {t("playground.optional", "Optional")}
                </Badge>
              </div>
              <Input
                type="password"
                value={byokKey}
                onChange={(e) => onByokKeyChange(e.target.value)}
                placeholder="sk-..."
                className="h-8 text-xs font-mono"
              />
              <p className="text-[10px] text-muted-foreground leading-normal">
                {t(
                  "playground.byok_note",
                  "Sent directly via request header for live completions. Never persisted or written to logs."
                )}
              </p>
            </div>

            {/* Save to Agent CTA */}
            {canUpdateAgent && (
              <div className="pt-2">
                <Button
                  onClick={onSaveToAgent}
                  disabled={savingOverrides}
                  size="action"
                  className="w-full text-xs font-medium gap-1.5 shadow-xs"
                >
                  {savingOverrides ? (
                    <DotmSquare4 size={14} color="#FFFFFF" />
                  ) : (
                    <>
                      <Save className="size-3.5" />
                      <span>{t("playground.save_to_agent", "Save Settings to Agent")}</span>
                    </>
                  )}
                </Button>
                <p className="text-[10px] text-muted-foreground text-center mt-1.5">
                  {t("playground.save_note", "Promotes model, temperature & instructions back to the agent definition.")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TELEMETRY & ASSEMBLED PROMPT */}
        {activeTab === "telemetry" && (
          <div className="space-y-4">
            {/* Token & Latency Metrics Card */}
            <div className="p-3 rounded-xl border border-border bg-card space-y-2.5 shadow-2xs">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Activity className="size-3.5 text-primary" />
                {t("playground.turn_telemetry", "Turn Telemetry & Cost")}
              </span>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border">
                  <span className="text-[10px] text-muted-foreground">
                    {t("playground.prompt_tokens", "Prompt Tokens")}
                  </span>
                  <p className="font-mono font-semibold tabular-nums text-foreground mt-0.5">
                    {latestMessage?.tokens_prompt ?? 0}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border">
                  <span className="text-[10px] text-muted-foreground">
                    {t("playground.completion_tokens", "Completion Tokens")}
                  </span>
                  <p className="font-mono font-semibold tabular-nums text-foreground mt-0.5">
                    {latestMessage?.tokens_completion ?? 0}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border">
                  <span className="text-[10px] text-muted-foreground">
                    {t("playground.total_tokens", "Total Tokens")}
                  </span>
                  <p className="font-mono font-semibold tabular-nums text-foreground mt-0.5">
                    {latestMessage?.tokens_total ?? 0}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border">
                  <span className="text-[10px] text-muted-foreground">
                    {t("playground.latency", "Latency")}
                  </span>
                  <p className="font-mono font-semibold tabular-nums text-foreground mt-0.5">
                    {latestMessage ? `${Math.round(latestMessage.latency_ms)}ms` : "0ms"}
                  </p>
                </div>
              </div>

              {latestExecutionCode && (
                <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                  <span className="text-[11px] text-muted-foreground">
                    {t("playground.execution_run", "Execution Run")}:
                  </span>
                  <Link
                    href={`/dashboard/executions?search=${latestExecutionCode}`}
                    className="font-mono text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                  >
                    <span>{latestExecutionCode}</span>
                    <ExternalLink className="size-3" />
                  </Link>
                </div>
              )}
            </div>

            {/* Assembled Messages Snapshot sent to the LLM */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Terminal className="size-3.5 text-muted-foreground" />
                {t("playground.assembled_prompt", "Exact Assembled Prompt (LLM Input)")}
              </span>

              {latestAssembledPrompt && latestAssembledPrompt.length > 0 ? (
                <div className="space-y-2">
                  {latestAssembledPrompt.map((msg, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-border bg-card p-2.5 space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <Badge
                          variant={msg.role === "system" ? "outline" : "secondary"}
                          size="sm"
                          className="h-4 px-1 font-mono uppercase text-[9px]"
                        >
                          {msg.role}
                        </Badge>
                        <span className="text-muted-foreground tabular-nums">
                          {msg.content.length} chars
                        </span>
                      </div>
                      <div className="font-mono text-[11px] leading-relaxed text-muted-foreground bg-zinc-50 dark:bg-zinc-900/60 p-2 rounded-lg whitespace-pre-wrap select-text max-h-48 overflow-y-auto">
                        {msg.content}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                  <Terminal className="size-6 mx-auto mb-1.5 text-zinc-300 dark:text-zinc-700" />
                  <p>{t("playground.no_prompt_snapshot", "No assembled prompt snapshot available yet.")}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
