"use client";

import React from "react";
import { Cpu, FileText, Layers, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import { useI18n } from "@/context/i18n-context";
import type { KnowledgeBaseKPIStats } from "./types";

interface KPISummaryProps {
  stats?: KnowledgeBaseKPIStats | null;
  loading?: boolean;
}

export function KnowledgeBaseKPISummary({ stats, loading = false }: KPISummaryProps) {
  const { t } = useI18n();

  const safeStats: KnowledgeBaseKPIStats = {
    total_documents: stats?.total_documents ?? 0,
    indexed_documents: stats?.indexed_documents ?? 0,
    pending_documents: stats?.pending_documents ?? 0,
    failed_documents: stats?.failed_documents ?? 0,
    total_chunks: stats?.total_chunks ?? 0,
    total_tokens: stats?.total_tokens ?? 0,
    health_percentage:
      stats?.health_percentage ??
      (stats?.total_documents
        ? Math.round(((stats.indexed_documents ?? 0) / stats.total_documents) * 100)
        : 100),
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Documents */}
      <Card
        size="sm"
        className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)] rounded-xl"
      >
        <CardContent className="space-y-2 pt-3 pb-3">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{t("knowledge_base.total_docs", "Total Documents")}</span>
            <FileText className="size-4 text-zinc-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? "—" : safeStats.total_documents.toLocaleString()}
          </div>
          <SegmentedProgress
            value={safeStats.indexed_documents}
            max={Math.max(safeStats.total_documents, 1)}
            segments={36}
            colorClass="bg-zinc-900 dark:bg-zinc-100"
          />
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {loading
              ? "..."
              : `${safeStats.indexed_documents} ${t("knowledge_base.status_indexed", "indexed")} · ${safeStats.pending_documents} ${t("knowledge_base.status_pending", "pending")} · ${safeStats.failed_documents} ${t("knowledge_base.status_failed", "failed")}`}
          </p>
        </CardContent>
      </Card>

      {/* 2. Indexed Chunks */}
      <Card
        size="sm"
        className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)] rounded-xl"
      >
        <CardContent className="space-y-2 pt-3 pb-3">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{t("knowledge_base.indexed_chunks", "Indexed Chunks")}</span>
            <Layers className="size-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? "—" : safeStats.total_chunks.toLocaleString()}
          </div>
          <SegmentedProgress
            value={safeStats.total_chunks > 0 ? 100 : 0}
            max={100}
            segments={36}
            colorClass="bg-blue-500"
          />
          <p className="text-[11px] text-muted-foreground">
            {t("knowledge_base.searchable_vectors", "Searchable vector representations")}
          </p>
        </CardContent>
      </Card>

      {/* 3. Total Tokens */}
      <Card
        size="sm"
        className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)] rounded-xl"
      >
        <CardContent className="space-y-2 pt-3 pb-3">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{t("knowledge_base.total_tokens", "Total Tokens")}</span>
            <Cpu className="size-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? "—" : safeStats.total_tokens.toLocaleString()}
          </div>
          <SegmentedProgress
            value={Math.min(100, (safeStats.total_tokens / 100_000) * 100)}
            max={100}
            segments={36}
            colorClass="bg-indigo-500"
          />
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {loading
              ? "..."
              : `${(safeStats.total_tokens / 1000).toFixed(1)}k ${t("knowledge_base.tokens_stored", "embedded tokens stored")}`}
          </p>
        </CardContent>
      </Card>

      {/* 4. Indexing Health */}
      <Card
        size="sm"
        className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)] rounded-xl"
      >
        <CardContent className="space-y-2 pt-3 pb-3">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{t("knowledge_base.indexing_health", "Indexing Health")}</span>
            <Sparkles className="size-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? "—" : `${safeStats.health_percentage}%`}
          </div>
          <SegmentedProgress
            value={safeStats.health_percentage ?? 100}
            max={100}
            segments={36}
            colorClass={
              (safeStats.health_percentage ?? 100) >= 90
                ? "bg-emerald-500"
                : (safeStats.health_percentage ?? 100) >= 50
                  ? "bg-amber-500"
                  : "bg-red-500"
            }
          />
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {safeStats.failed_documents > 0
              ? `${safeStats.failed_documents} ${t("knowledge_base.failed_reindex", "failed - retry recommended")}`
              : t("knowledge_base.all_healthy", "All documents indexed cleanly")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
