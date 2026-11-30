export interface KnowledgeBaseKPIStats {
  total_documents: number;
  indexed_documents: number;
  pending_documents: number;
  failed_documents: number;
  total_chunks: number;
  total_tokens: number;
  health_percentage?: number;
}

export interface KnowledgeBaseData {
  id: string;
  tenant_id: string;
  project_id?: string | null;
  agent_id: string;
  embedding_model_id: string;
  embedding_model_name?: string | null;
  embedding_model_provider?: string | null;
  embedding_dimensions: number;
  chunk_size: number;
  chunk_overlap: number;
  top_k: number;
  hybrid_alpha: number;
  created_at: string;
  updated_at: string;
  stats?: KnowledgeBaseKPIStats;
  kpi_stats?: KnowledgeBaseKPIStats;
}

export interface KnowledgeBaseUpdatePayload {
  embedding_model_id?: string;
  embedding_dimensions?: number;
  chunk_size?: number;
  chunk_overlap?: number;
  top_k?: number;
  hybrid_alpha?: number;
}

export interface KBDocumentRow {
  id: string;
  tenant_id: string;
  knowledge_base_id: string;
  media_file_id: string;
  status: "pending" | "processing" | "indexed" | "failed";
  chunk_count: number;
  token_count: number;
  error_message?: string | null;
  indexed_at?: string | null;
  file_name: string;
  file_size?: number | null;
  extension?: string | null;
  checksum_sha256?: string | null;
  embedding_model_name?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  uuid: string;
}

export interface RetrievedChunk {
  chunk_id: string;
  document_id: string;
  content: string;
  token_count: number;
  rrf_score: number;
  dense_rank?: number | null;
  sparse_rank?: number | null;
  file_name?: string | null;
  page?: number | null;
  section?: string | null;
  metadata?: Record<string, unknown>;
}

export interface KBQueryResponse {
  query: string;
  top_k: number;
  hybrid_alpha: number;
  latency_ms: number;
  total_candidates: number;
  chunks: RetrievedChunk[];
}

export interface EmbeddingModelOption {
  id: string;
  model_id: string;
  name: string;
  provider: string;
  context_window: number;
  embedding_dimensions: number;
  capabilities: string[];
}
