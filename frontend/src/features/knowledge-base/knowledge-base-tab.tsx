"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/context/i18n-context";
import { knowledgeBaseApi } from "./api";
import { DocumentsTable } from "./documents-table";
import { KnowledgeBaseKPISummary } from "./kpi-summary";
import { RAGSettingsCard } from "./rag-settings-card";
import { RetrievalPlaygroundSheet } from "./retrieval-playground-sheet";
import type { KnowledgeBaseData } from "./types";
import { UploadDocumentsSheet } from "./upload-sheet";

interface KnowledgeBaseTabProps {
  agentId: string;
}

export function KnowledgeBaseTab({ agentId }: KnowledgeBaseTabProps) {
  const { t } = useI18n();

  const [kbData, setKbData] = useState<KnowledgeBaseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);

  const fetchKnowledgeBase = useCallback(async () => {
    try {
      const data = await knowledgeBaseApi.getKnowledgeBase(agentId);
      setKbData(data);
      setError(null);
    } catch (err: any) {
      setError(
        err?.message ||
          t("knowledge_base.load_failed", "Failed to load knowledge base information")
      );
    } finally {
      setLoading(false);
    }
  }, [agentId, t]);

  useEffect(() => {
    fetchKnowledgeBase();
  }, [fetchKnowledgeBase]);

  if (loading && !kbData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (error || !kbData) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-destructive/20 bg-destructive/5 space-y-3">
        <TriangleAlert className="size-10 text-destructive" />
        <p className="text-sm font-semibold text-foreground">
          {t("knowledge_base.error_title", "Failed to load Knowledge Base")}
        </p>
        <p className="text-xs text-muted-foreground max-w-md">{error}</p>
        <Button
          type="button"
          variant="outline"
          size="action"
          onClick={() => {
            setLoading(true);
            fetchKnowledgeBase();
          }}
        >
          <RefreshCw className="size-4 me-1.5" />
          {t("common.retry", "Retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Top KPI Summary Row */}
      <KnowledgeBaseKPISummary stats={kbData.kpi_stats || kbData.stats} />

      {/* 2. Documents Management Table */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t("knowledge_base.documents_title", "Knowledge Base Documents")}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t(
            "knowledge_base.documents_subtitle",
            "Indexed files and documents that empower this agent with semantic retrieval context."
          )}
        </p>
        <DocumentsTable
          agentId={agentId}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenPlayground={() => setPlaygroundOpen(true)}
          onRefreshKPI={fetchKnowledgeBase}
        />
      </div>

      {/* 3. RAG Settings Card */}
      <RAGSettingsCard
        agentId={agentId}
        data={kbData}
        onUpdated={(updated) => setKbData(updated)}
      />

      {/* 4. Upload Sheet */}
      <UploadDocumentsSheet
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        agentId={agentId}
        onSuccess={fetchKnowledgeBase}
      />

      {/* 5. Retrieval Playground Sheet */}
      <RetrievalPlaygroundSheet
        open={playgroundOpen}
        onOpenChange={setPlaygroundOpen}
        agentId={agentId}
        defaultTopK={kbData.top_k}
        defaultHybridAlpha={kbData.hybrid_alpha}
      />
    </div>
  );
}
