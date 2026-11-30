export interface CitationItem {
  citation_index: number;
  chunk_id: string;
  document_id: string;
  file_name: string;
  page?: number | null;
  section?: string | null;
  rrf_score: number;
  dense_similarity?: number | null;
  content?: string;
}

export interface RAGDecisionMeta {
  mode: "auto" | "always" | "off";
  triggered: boolean;
  reason: string;
  max_similarity?: number | null;
  chunks_used: number;
  latency_ms: number;
}

export interface PlaygroundMessage {
  id: string;
  uuid?: string;
  session_id: string;
  agent_id: string;
  execution_id?: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  model_used?: string | null;
  provider_mode: "live" | "simulated";
  tokens_prompt: number;
  tokens_completion: number;
  tokens_total: number;
  latency_ms: number;
  cost_usd: number;
  citations_json?: CitationItem[] | null;
  rag_meta_json?: RAGDecisionMeta | null;
  assembled_prompt_json?: Array<{ role: string; content: string }> | null;
  created_at: string;
}

export interface PlaygroundSessionConfig {
  model_id?: string;
  temperature?: number;
  max_tokens?: number;
  system_prompt?: string;
  rag_mode?: "auto" | "always" | "off";
  top_k?: number;
  hybrid_alpha?: number;
  [key: string]: any;
}

export interface PlaygroundSession {
  id: string;
  uuid?: string;
  tenant_id: string;
  agent_id: string;
  title: string;
  config_json: PlaygroundSessionConfig;
  last_message_at?: string | null;
  created_at: string;
  updated_at: string;
  message_count?: number;
  messages?: PlaygroundMessage[];
}

export interface PlaygroundTurnPayload {
  prompt: string;
  model_id?: string;
  temperature?: number;
  max_tokens?: number;
  system_prompt?: string;
  rag_mode?: "auto" | "always" | "off";
  top_k?: number;
  hybrid_alpha?: number;
}

export interface SaveOverridesPayload {
  model?: string;
  temperature?: number;
  system_prompt?: string;
}

export interface SSEMetadataEventData {
  session_id: string;
  user_message_id: string;
  provider_mode: "live" | "simulated";
  model: string;
  rag_decision: RAGDecisionMeta;
  citations: CitationItem[];
  assembled_prompt: Array<{ role: string; content: string }>;
}

export interface SSEDoneEventData {
  message: PlaygroundMessage;
  execution_id: string;
  run_code: string;
  metrics: {
    latency_ms: number;
    tokens_prompt: number;
    tokens_completion: number;
    tokens_total: number;
    cost_usd: number;
    provider_mode: "live" | "simulated";
  };
}
