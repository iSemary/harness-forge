import api, { type ApiAxiosResponse } from "@/lib/api";
import { uploadMediaBulk, type UploadedMedia } from "@/lib/media";
import type { PaginatedResponse, TableParams } from "@/lib/resources";
import type {
  EmbeddingModelOption,
  KBDocumentRow,
  KBQueryResponse,
  KnowledgeBaseData,
  KnowledgeBaseUpdatePayload,
} from "./types";

export const knowledgeBaseApi = {
  async getKnowledgeBase(agentId: string): Promise<KnowledgeBaseData> {
    const res = await api.get(`/agents/${agentId}/knowledge-base`);
    return (res.data?.data ?? res.data) as KnowledgeBaseData;
  },

  async updateKnowledgeBase(
    agentId: string,
    payload: KnowledgeBaseUpdatePayload
  ): Promise<KnowledgeBaseData> {
    const res = await api.put(`/agents/${agentId}/knowledge-base`, payload);
    return (res.data?.data ?? res.data) as KnowledgeBaseData;
  },

  async listDocuments(
    agentId: string,
    params: TableParams = {}
  ): Promise<PaginatedResponse<KBDocumentRow>> {
    const res = await api.get(`/agents/${agentId}/knowledge-base/documents`, {
      params: {
        page: params.page ?? 1,
        per_page: params.per_page ?? 10,
        search: params.search,
        status: params.status,
        trashed: params.trashed ?? "without",
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
      },
    });

    const items = (res.data?.data ?? res.data) as KBDocumentRow[];
    const meta = (res as ApiAxiosResponse).apiMeta ?? {};

    return {
      data: items,
      meta: {
        current_page: Number(meta.current_page ?? params.page ?? 1),
        last_page: Number(meta.last_page ?? 1),
        per_page: Number(meta.per_page ?? params.per_page ?? 10),
        total: Number(meta.total ?? items.length),
      },
    };
  },

  async attachDocuments(
    agentId: string,
    mediaFileIds: string[]
  ): Promise<Array<{ document_id?: string; media_file_id: string; status: string; message: string }>> {
    const res = await api.post(`/agents/${agentId}/knowledge-base/documents`, {
      media_file_ids: mediaFileIds,
    });
    return (res.data?.data ?? res.data) as Array<{
      document_id?: string;
      media_file_id: string;
      status: string;
      message: string;
    }>;
  },

  async reindexDocument(agentId: string, docId: string): Promise<{ document_id: string; status: string; message: string }> {
    const res = await api.post(`/agents/${agentId}/knowledge-base/documents/${docId}/reindex`);
    return (res.data?.data ?? res.data) as { document_id: string; status: string; message: string };
  },

  async deleteDocument(agentId: string, docId: string): Promise<void> {
    await api.delete(`/agents/${agentId}/knowledge-base/documents/${docId}`);
  },

  async queryKnowledgeBase(
    agentId: string,
    payload: { query: string; top_k?: number; hybrid_alpha?: number }
  ): Promise<KBQueryResponse> {
    const res = await api.post(`/agents/${agentId}/knowledge-base/query`, payload);
    return (res.data?.data ?? res.data) as KBQueryResponse;
  },

  async listEmbeddingModels(): Promise<EmbeddingModelOption[]> {
    const res = await api.get("/models", {
      params: { capability: "embedding", per_page: 50 },
    });
    const items = (res.data?.data ?? res.data) as any[];
    return (items || []).map((m) => ({
      id: String(m.id ?? m.model_id),
      model_id: String(m.model_id),
      name: String(m.name),
      provider: String(m.provider),
      context_window: Number(m.context_window ?? 0),
      embedding_dimensions: Number(m.embedding_dimensions ?? 1536),
      capabilities: Array.isArray(m.capabilities) ? m.capabilities : [],
    }));
  },

  async uploadAndAttachDocuments(
    agentId: string,
    files: File[]
  ): Promise<UploadedMedia[]> {
    const uploaded = await uploadMediaBulk(files, {
      folder: "knowledge",
      access_level: "private",
    });
    const mediaIds = uploaded.map((u) => u.id);
    await knowledgeBaseApi.attachDocuments(agentId, mediaIds);
    return uploaded;
  },
};
