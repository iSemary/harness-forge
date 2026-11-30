"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Clock,
  CornerDownLeft,
  FileText,
  Hash,
  Layers,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import { knowledgeBaseApi } from "./api";
import type { KBQueryResponse, RetrievedChunk } from "./types";

interface RetrievalPlaygroundProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentId: string;
  defaultTopK?: number;
  defaultHybridAlpha?: number;
}

export function RetrievalPlaygroundSheet({
  open,
  onOpenChange,
  agentId,
  defaultTopK = 5,
  defaultHybridAlpha = 0.7,
}: RetrievalPlaygroundProps) {
  const { t, isRTL } = useI18n();

  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState(defaultTopK);
  const [hybridAlpha, setHybridAlpha] = useState(defaultHybridAlpha);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<KBQueryResponse | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setIsSearching(true);
    try {
      const res = await knowledgeBaseApi.queryKnowledgeBase(agentId, {
        query: trimmed,
        top_k: Number(topK),
        hybrid_alpha: Number(hybridAlpha),
      });
      setResults(res);
    } catch (err: any) {
      toast.error(
        err?.message ||
          t("knowledge_base.retrieval_failed", "Failed to perform knowledge base retrieval")
      );
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        widthPreset="lg"
        side={isRTL ? "left" : "right"}
        storageKey="hf_sheet_kb_playground"
      >
        <div className="flex h-full flex-col">
          <SheetHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-foreground">
                <Sparkles className="size-4" />
              </div>
              <div>
                <SheetTitle>
                  {t("knowledge_base.playground_title", "Retrieval Playground")}
                </SheetTitle>
                <SheetDescription>
                  {t(
                    "knowledge_base.playground_desc",
                    "Simulate hybrid vector & full-text search against this agent's knowledge base in real-time."
                  )}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Search Controls */}
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 bg-muted/20 space-y-4">
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute start-3 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    "knowledge_base.query_placeholder",
                    "Type a question or semantic query to test retrieval..."
                  )}
                  className="ps-9 h-9 text-xs"
                  disabled={isSearching}
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                variant="dark"
                size="action"
                disabled={!query.trim()}
                loading={isSearching}
              >
                <CornerDownLeft className="size-4 me-1.5" />
                {t("knowledge_base.test_query", "Run Search")}
              </Button>
            </form>

            {/* Tuning Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="flex items-center justify-between gap-3 bg-background p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                <Label className="text-xs text-muted-foreground">
                  {t("knowledge_base.top_k", "Top K Chunks")}
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="h-7 w-16 text-xs text-end tabular-nums"
                  disabled={isSearching}
                />
              </div>

              <div className="flex items-center justify-between gap-3 bg-background p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {t("knowledge_base.alpha", "Hybrid Alpha")}
                  </Label>
                  <span className="font-mono text-[11px] text-foreground tabular-nums">
                    ({hybridAlpha.toFixed(2)})
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hybridAlpha}
                  onChange={(e) => setHybridAlpha(parseFloat(e.target.value))}
                  disabled={isSearching}
                  className="w-24 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* Results Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {results && (
              <div className="flex items-center justify-between pb-2 border-b border-zinc-200 dark:border-zinc-800 text-xs">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    size="sm"
                    className="border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 gap-1 font-mono text-[11px] h-5 tabular-nums"
                  >
                    <Zap className="size-3" />
                    {results.latency_ms.toFixed(1)} ms
                  </Badge>
                  <span className="text-muted-foreground tabular-nums">
                    {results.chunks.length} of {results.total_candidates} candidates ranked
                  </span>
                </div>

                <span className="text-muted-foreground text-[11px]">
                  RRF: Dense (pgvector) + Sparse (tsvector)
                </span>
              </div>
            )}

            {results?.chunks.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
                <BookOpen className="size-10 text-muted-foreground/50" />
                <p className="text-sm font-medium text-foreground">
                  {t("knowledge_base.no_chunks_found", "No matching chunks found")}
                </p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {t(
                    "knowledge_base.no_chunks_hint",
                    "Try adjusting your query phrasing or upload additional reference documents to this knowledge base."
                  )}
                </p>
              </div>
            )}

            {!results && (
              <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
                <Search className="size-10 text-muted-foreground/40" />
                <p className="text-sm font-medium text-foreground">
                  {t("knowledge_base.ready_to_query", "Ready for Testing")}
                </p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {t(
                    "knowledge_base.ready_hint",
                    "Enter a search query above to see ranked chunks, cosine vector similarity, full-text ranks, and citations."
                  )}
                </p>
              </div>
            )}

            {results && results.chunks.length > 0 && (
              <div className="space-y-4">
                {results.chunks.map((chunk: RetrievedChunk, index: number) => (
                  <div
                    key={chunk.chunk_id || index}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-card p-4 space-y-3 shadow-xs"
                  >
                    {/* Header with Badges & Citations */}
                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                          #{index + 1}
                        </span>
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                          <FileText className="size-3.5 text-blue-500" />
                          <span className="truncate max-w-[220px]">
                            {chunk.file_name || t("knowledge_base.unnamed_doc", "Document")}
                          </span>
                        </div>
                        {chunk.page && (
                          <Badge variant="outline" size="sm" className="text-[10px] h-5 tabular-nums">
                            p. {chunk.page}
                          </Badge>
                        )}
                        {chunk.section && (
                          <Badge variant="outline" size="sm" className="text-[10px] h-5">
                            § {chunk.section}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <Badge
                          variant="outline"
                          size="sm"
                          className="bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 h-5 tabular-nums"
                        >
                          RRF: {chunk.rrf_score.toFixed(4)}
                        </Badge>
                        {chunk.dense_rank && (
                          <Badge variant="outline" size="sm" className="h-5 tabular-nums">
                            Vector: #{chunk.dense_rank}
                          </Badge>
                        )}
                        {chunk.sparse_rank && (
                          <Badge variant="outline" size="sm" className="h-5 tabular-nums">
                            FTS: #{chunk.sparse_rank}
                          </Badge>
                        )}
                        <span className="text-muted-foreground tabular-nums">
                          {chunk.token_count} toks
                        </span>
                      </div>
                    </div>

                    {/* Content Snippet */}
                    <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800/80 p-3 text-xs leading-relaxed text-foreground whitespace-pre-wrap font-sans select-text">
                      {chunk.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
