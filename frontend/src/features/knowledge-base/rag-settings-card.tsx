"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Cpu, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/context/i18n-context";
import { knowledgeBaseApi } from "./api";
import type { EmbeddingModelOption, KnowledgeBaseData } from "./types";

interface RAGSettingsCardProps {
  agentId: string;
  data: KnowledgeBaseData;
  onUpdated: (updated: KnowledgeBaseData) => void;
}

export function RAGSettingsCard({ agentId, data, onUpdated }: RAGSettingsCardProps) {
  const { t } = useI18n();

  const [models, setModels] = useState<EmbeddingModelOption[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);

  // Form State
  const [selectedModelId, setSelectedModelId] = useState(data.embedding_model_id);
  const [chunkSize, setChunkSize] = useState(data.chunk_size);
  const [chunkOverlap, setChunkOverlap] = useState(data.chunk_overlap);
  const [topK, setTopK] = useState(data.top_k);
  const [hybridAlpha, setHybridAlpha] = useState(data.hybrid_alpha);

  const [isSaving, setIsSaving] = useState(false);
  const [confirmReindexOpen, setConfirmReindexOpen] = useState(false);

  // Load available embedding models from utilities DB
  useEffect(() => {
    let mounted = true;
    const fetchModels = async () => {
      setLoadingModels(true);
      try {
        const list = await knowledgeBaseApi.listEmbeddingModels();
        if (mounted) {
          setModels(list);
        }
      } catch (err: any) {
        toast.error(
          err?.message ||
            t("knowledge_base.load_models_failed", "Failed to load embedding models")
        );
      } finally {
        if (mounted) setLoadingModels(false);
      }
    };
    fetchModels();
    return () => {
      mounted = false;
    };
  }, [t]);

  // Sync state if initial data changes externally
  useEffect(() => {
    setSelectedModelId(data.embedding_model_id);
    setChunkSize(data.chunk_size);
    setChunkOverlap(data.chunk_overlap);
    setTopK(data.top_k);
    setHybridAlpha(data.hybrid_alpha);
  }, [data]);

  const selectedModel = models.find(
    (m) => m.id === selectedModelId || m.model_id === selectedModelId
  );

  const isReindexTriggered =
    selectedModelId !== data.embedding_model_id ||
    chunkSize !== data.chunk_size ||
    chunkOverlap !== data.chunk_overlap;

  const executeSave = async () => {
    setIsSaving(true);
    try {
      const payload = {
        embedding_model_id: selectedModelId,
        embedding_dimensions: selectedModel?.embedding_dimensions,
        chunk_size: Number(chunkSize),
        chunk_overlap: Number(chunkOverlap),
        top_k: Number(topK),
        hybrid_alpha: Number(hybridAlpha),
      };

      const updated = await knowledgeBaseApi.updateKnowledgeBase(agentId, payload);
      toast.success(
        t(
          "knowledge_base.settings_saved",
          isReindexTriggered
            ? "Knowledge Base settings saved. Re-indexing queued for existing documents."
            : "Knowledge Base settings saved successfully."
        )
      );
      onUpdated(updated);
    } catch (err: any) {
      toast.error(
        err?.message ||
          t("knowledge_base.save_settings_failed", "Failed to save Knowledge Base settings")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (chunkOverlap >= chunkSize) {
      toast.error(
        t(
          "knowledge_base.invalid_overlap",
          "Chunk overlap must be strictly less than chunk size."
        )
      );
      return;
    }

    const totalDocs =
      data.kpi_stats?.total_documents ?? data.stats?.total_documents ?? 0;
    if (isReindexTriggered && totalDocs > 0) {
      setConfirmReindexOpen(true);
    } else {
      executeSave();
    }
  };

  return (
    <Card className="rounded-xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xs">
      <CardHeader className="pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-foreground">
              <Settings2 className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                {t("knowledge_base.rag_settings", "RAG Configuration")}
              </CardTitle>
              <CardDescription className="text-xs">
                {t(
                  "knowledge_base.rag_settings_desc",
                  "Configure chunking strategy, dense embedding model, and hybrid retrieval balance."
                )}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleFormSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 1. Embedding Model */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-foreground">
                {t("knowledge_base.embedding_model", "Embedding Model")}
              </Label>
              <Select
                value={selectedModelId}
                onValueChange={(val) => setSelectedModelId(val ?? "")}
                disabled={loadingModels || isSaving}
              >
                <SelectTrigger size="sm" className="h-9 w-full text-xs">
                  <SelectValue
                    placeholder={
                      loadingModels
                        ? t("common.loading", "Loading...")
                        : t("knowledge_base.select_model", "Select embedding model...")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium">{m.name}</span>
                        <span className="text-muted-foreground text-[11px] tabular-nums">
                          {m.provider} · {m.embedding_dimensions}d
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {t(
                  "knowledge_base.embedding_model_hint",
                  "The vector embedding model used to transform text chunks into semantic embeddings."
                )}
              </p>
            </div>

            {/* 2. Top-K Candidates */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-foreground">
                {t("knowledge_base.top_k", "Top K Retrieved Chunks")}
              </Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
                className="h-9 text-xs tabular-nums"
                disabled={isSaving}
              />
              <p className="text-[11px] text-muted-foreground">
                {t(
                  "knowledge_base.top_k_hint",
                  "Number of highest-ranked chunks injected into the agent's context window."
                )}
              </p>
            </div>

            {/* 3. Chunk Size */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-foreground">
                {t("knowledge_base.chunk_size", "Chunk Size (Tokens)")}
              </Label>
              <Input
                type="number"
                min={100}
                max={2000}
                step={20}
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="h-9 text-xs tabular-nums"
                disabled={isSaving}
              />
              <p className="text-[11px] text-muted-foreground">
                {t(
                  "knowledge_base.chunk_size_hint",
                  "Target token size per text chunk (default: 600 tokens)."
                )}
              </p>
            </div>

            {/* 4. Chunk Overlap */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-foreground">
                {t("knowledge_base.chunk_overlap", "Chunk Overlap (Tokens)")}
              </Label>
              <Input
                type="number"
                min={0}
                max={500}
                step={10}
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
                className="h-9 text-xs tabular-nums"
                disabled={isSaving}
              />
              <p className="text-[11px] text-muted-foreground">
                {t(
                  "knowledge_base.chunk_overlap_hint",
                  "Tokens shared across adjacent chunks to preserve boundary context (default: 80 tokens)."
                )}
              </p>
            </div>
          </div>

          {/* 5. Hybrid Retrieval Alpha */}
          <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-900">
            <div className="flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <Label className="text-xs font-medium text-foreground">
                  {t("knowledge_base.hybrid_alpha", "Hybrid Search Balance (Alpha)")}
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {t(
                    "knowledge_base.hybrid_alpha_desc",
                    "Balances between Keyword Full-Text Search (0.0) and Dense Semantic Vector Search (1.0)."
                  )}
                </p>
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums text-foreground bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md">
                {hybridAlpha.toFixed(2)}
              </div>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={hybridAlpha}
                onChange={(e) => setHybridAlpha(parseFloat(e.target.value))}
                disabled={isSaving}
                className="w-full h-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-zinc-900 dark:accent-zinc-100"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>0.0 (Pure Keyword FTS)</span>
                <span>0.5 (Equal Weight)</span>
                <span>1.0 (Pure Vector Search)</span>
              </div>
            </div>
          </div>

          {/* Re-index notice if applicable */}
          {isReindexTriggered && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>
                {t(
                  "knowledge_base.reindex_alert",
                  "Modifying the embedding model or chunking parameters will automatically trigger a background re-index of all existing documents."
                )}
              </span>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="dark"
              size="action"
              loading={isSaving}
            >
              <Save className="size-4 me-1.5" />
              {t("common.save_changes", "Save Changes")}
            </Button>
          </div>
        </form>
      </CardContent>

      {/* Confirmation Modal for Re-index */}
      <ConfirmDialog
        open={confirmReindexOpen}
        onOpenChange={setConfirmReindexOpen}
        title={t("knowledge_base.confirm_reindex_title", "Trigger Knowledge Base Re-index?")}
        description={t(
          "knowledge_base.confirm_reindex_desc",
          "You have modified chunk parameters or the embedding model. Saving these changes will automatically re-index all existing documents in this knowledge base. The process runs asynchronously in the background. Do you wish to continue?"
        )}
        onConfirm={executeSave}
        confirmText={t("knowledge_base.reindex_and_save", "Save & Re-index")}
        loading={isSaving}
      />
    </Card>
  );
}
