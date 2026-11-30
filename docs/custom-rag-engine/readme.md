# Custom RAG Engine (Knowledge Base) Architecture

HarnessForge implements a production-grade, multi-tenant **Knowledge Base (Custom RAG Engine)** scoped per **Agent** (under a Project and Tenant). The engine combines dense vector search powered by PostgreSQL `pgvector` with sparse PostgreSQL Full-Text Search (FTS) fused via Reciprocal Rank Fusion (RRF), background asynchronous parsing and embedding, strict 5-role RBAC, automatic activity audit logging, and a Shadcn UI Kit AI Analytics interface.

---

## 1. Architectural Overview

```mermaid
flowchart TD
    subgraph Client ["Client / UI Layer (Next.js + Shadcn)"]
        UI_Studio["Agent Studio (/dashboard/agents/[id]?tab=knowledge-base)"]
        UI_KPI["KPI Cards (36-Segmented Micro-Bar Pills)"]
        UI_Table["Documents DataTable (3s Polling on Active Jobs)"]
        UI_Upload["Upload Documents Sheet (Drag & Drop Zone)"]
        UI_Settings["RAG Settings Card (Chunking & Embedding Model)"]
        UI_Playground["Retrieval Playground Drawer (Real-Time Search Simulation)"]
    end

    subgraph API ["FastAPI API Gateway (/apis/v1/)"]
        AuthGuard["5-Role RBAC (knowledge_base:read, manage, query)"]
        MediaAPI["/apis/v1/media/upload/bulk (Private Storage)"]
        KB_Router["/apis/v1/agents/{agent_id}/knowledge-base"]
        AuditRecorder["record_activity() (Audit Trail)"]
    end

    subgraph Worker ["Async Worker Pipeline (ARQ / Redis + In-Process Fallback)"]
        JobQueue["Redis Queue (redis:7-alpine)"]
        DocParser["DocumentParser (PyMuPDF, python-docx, Native Text)"]
        Chunker["StructureAwareChunker (Heading/Para Split + tiktoken)"]
        EmbedProvider["EmbeddingProvider (OpenAI, Gemini, Local Mock)"]
    end

    subgraph Storage ["Multi-Database Storage"]
        LandlordDB[("harnessforge_landlord (media_files, tenants)")]
        TenantDB[("harnessforge_{tenant} (pgvector, kb_*, agents)")]
        UtilDB[("harnessforge_utilities (ai_models, languages, translations)")]
    end

    subgraph Runtime ["Agent Execution Runtime"]
        RAGHook["AgentRuntimeRAGHook (Context Budgeting & Injection)"]
        LLM["LLM Invocation (with Retrieved Chunks & Citations)"]
    end

    UI_Upload -->|"1. Upload File"| MediaAPI
    MediaAPI --> LandlordDB
    UI_Upload -->|"2. Attach Media IDs"| KB_Router
    KB_Router --> AuthGuard
    KB_Router -->|"Enqueues (202 Accepted)"| JobQueue
    JobQueue --> DocParser
    DocParser --> Chunker
    Chunker --> EmbedProvider
    EmbedProvider -->|"Bulk Insert Chunks"| TenantDB
    EmbedProvider --> AuditRecorder
    
    UI_Playground -->|"Test Hybrid Query"| KB_Router
    KB_Router -->|"Dense Search (HNSW <=>)"| TenantDB
    KB_Router -->|"Sparse Search (GIN ts_rank_cd)"| TenantDB
    KB_Router -->|"Reciprocal Rank Fusion (RRF)"| UI_Playground

    Runtime --> RAGHook
    RAGHook -->|"Retrieve Top-K Context"| TenantDB
    RAGHook --> LLM
```

---

## 2. Database Schema & Vector Search (`pgvector`)

All Knowledge Base tables reside in the tenant's isolated database (`harnessforge_{tenant}`) and inherit `TenantScopedMixin` and `SoftDeleteMixin`.

### 2.1 Entity Relationship Model

```
 ┌──────────────────────┐         ┌──────────────────────┐
 │    knowledge_bases   │         │     media_files      │
 ├──────────────────────┤         │  (Landlord Database) │
 │ id (UUID PK)         │         └──────────┬───────────┘
 │ tenant_id (UUID)     │                    │
 │ agent_id (UUID FK)   │                    │ (Cross-DB Ref)
 │ embedding_model_id   │                    ▼
 │ embedding_dimensions │         ┌──────────────────────┐
 │ chunk_size           │         │     kb_documents     │
 │ chunk_overlap        │ 1     * ├──────────────────────┤
 │ top_k                ├────────►│ id (UUID PK)         │
 │ hybrid_alpha         │         │ knowledge_base_id FK │
 └──────────┬───────────┘         │ media_file_id (UUID) │
            │                     │ status, chunk_count  │
            │                     │ token_count, errors  │
            │ 1                   └──────────┬───────────┘
            │                                │
            │ *                              │ 1
            ▼                                ▼ *
 ┌───────────────────────────────────────────────────────┐
 │                       kb_chunks                       │
 ├───────────────────────────────────────────────────────┤
 │ id (UUID PK), tenant_id, agent_id, knowledge_base_id  │
 │ document_id (FK -> kb_documents.id, ondelete=CASCADE) │
 │ chunk_index (Integer), content (Text)                 │
 │ token_count (Integer)                                 │
 │ embedding (Vector), tsv (TSVECTOR)                    │
 │ metadata_json (JSONB: file_name, page, section, sha)  │
 └───────────────────────────────────────────────────────┘
```

### 2.2 Table Definitions

#### `knowledge_bases`
- `id`: UUID Primary Key.
- `tenant_id`: Foreign key referencing `tenants.id`.
- `agent_id`: Foreign key referencing `agents.id`, with a unique constraint (`ix_knowledge_bases_agent_id`) ensuring one Knowledge Base per agent.
- `project_id`: Optional nullable reference to `projects.id`.
- `embedding_model_id`: UUID referencing `ai_models.id` in `harnessforge_utilities`.
  > [!NOTE]
  > Because `harnessforge_utilities` is an isolated database, this reference is logical. Existence, active status, and `"embedding"` capability are validated in `KnowledgeBaseService`.
- `embedding_dimensions`: Target dimension (e.g., 768 for Gemini, 1536 for OpenAI `text-embedding-3-small`, 3072 for `text-embedding-3-large`).
- `chunk_size`: Target tokens per chunk (default: `600`).
- `chunk_overlap`: Overlapping tokens between adjacent chunks (default: `80`).
- `top_k`: Number of chunks injected into agent runtime context (default: `5`).
- `hybrid_alpha`: Balance between Dense Vector Search ($1.0$) and Full-Text Search ($0.0$) (default: `0.7`).

#### `kb_documents`
- `id`: UUID Primary Key.
- `knowledge_base_id`: Foreign key referencing `knowledge_bases.id` (`ondelete="CASCADE"`).
- `media_file_id`: Logical foreign key referencing `media_files.id` in `harnessforge_landlord`.
- `status`: Lifecycle state (`pending` | `processing` | `indexed` | `failed`).
- `chunk_count`: Total chunks generated.
- `token_count`: Total tokens stored.
- `error_message`: Nullable error trace on failure.
- `indexed_at`: Timestamp of successful vector indexing.

#### `kb_chunks`
- `id`: UUID Primary Key.
- `tenant_id`: Multi-tenant isolation scope.
- `agent_id`: Agent scoping index.
- `knowledge_base_id`: Foreign key referencing `knowledge_bases.id`.
- `document_id`: Foreign key referencing `kb_documents.id` (`ondelete="CASCADE"`).
- `chunk_index`: Zero-based sequential position within the document.
- `content`: Plaintext chunk content.
- `token_count`: Chunk token length calculated via `tiktoken`.
- `embedding`: Flexible vector column (`Vector()`).
- `tsv`: PostgreSQL `TSVECTOR` automatically generated for Full-Text Search.
- `metadata_json`: JSONB object containing `file_name`, `page`, `section`, and `checksum_sha256`.

### 2.3 Index Strategy & pgvector Constraints

```sql
-- Full-Text Search index
CREATE INDEX ix_kb_chunks_tsv ON kb_chunks USING gin (tsv);

-- Partial HNSW Cosine Index for 768 Dimensions (Gemini)
CREATE INDEX ix_kb_chunks_emb_768 ON kb_chunks 
USING hnsw ((embedding::vector(768)) vector_cosine_ops) 
WHERE vector_dims(embedding) = 768;

-- Partial HNSW Cosine Index for 1536 Dimensions (OpenAI Small)
CREATE INDEX ix_kb_chunks_emb_1536 ON kb_chunks 
USING hnsw ((embedding::vector(1536)) vector_cosine_ops) 
WHERE vector_dims(embedding) = 1536;

-- Composite B-Tree index for tenant/agent document chunk isolation
CREATE INDEX ix_kb_chunks_tenant_agent_doc ON kb_chunks (tenant_id, agent_id, document_id);
```

> [!IMPORTANT]
> **pgvector HNSW Dimension Cap:** `pgvector` enforces an index dimension ceiling of 2,000 dimensions (`column cannot have more than 2000 dimensions for hnsw index`). Therefore, models with $\le 2000$ dimensions (such as 768 and 1536) leverage fast approximate nearest neighbor (ANN) HNSW indexes, while high-dimension models (such as 3072) utilize exact vector distance queries.

---

## 3. Media Ingestion Pipeline

### 3.1 Zero Duplicate File Storage
The Knowledge Base reuses the centralized `/apis/v1/media` endpoint:
1. Files are uploaded via `uploadMediaBulk()` with `access_level="private"` and `folder="knowledge"`.
2. Physical binaries are stored in `backend/storage/{storage_key}`.
3. Media metadata and `checksum_sha256` are persisted in `media_files`.
4. Attachment to an agent's Knowledge Base passes `media_file_ids` to `POST /apis/v1/agents/{agent_id}/knowledge-base/documents`.

### 3.2 SHA-256 Deduplication Guard
Before scheduling ingestion, `KnowledgeBaseService` inspects the SHA-256 checksum:
```python
existing_checksum = await session.execute(
    select(KBDocument)
    .join(MediaFile, KBDocument.media_file_id == MediaFile.id)
    .where(
        KBDocument.knowledge_base_id == kb.id,
        MediaFile.checksum_sha256 == media_file.checksum_sha256,
        KBDocument.status == "indexed",
        KBDocument.deleted_at.is_(None),
    )
)
if existing_checksum.scalar_one_or_none():
    # Skips re-parsing and re-embedding; returns already-indexed notification
```

### 3.3 Safe Multi-Format Parsing
[`DocumentParser`](file:///home/abdelrahman/me/harness-forge/backend/app/modules/knowledge_base/parser.py#L18) parses formats within a strict 20MB limit:

| File Format | Parser Engine | Extracted Metadata |
| :--- | :--- | :--- |
| **PDF (`.pdf`)** | `pymupdf` (`fitz`) | Page number, section headings, page-segmented text |
| **Word (`.docx`)** | `python-docx` | Paragraph structure, heading levels (`Heading 1`, `Heading 2`) |
| **Markdown (`.md`)** | Native UTF-8 Reader | Markdown heading boundaries (`#`, `##`, `###`) |
| **CSV (`.csv`)** | Python `csv.reader` | Header schema, row serialization |
| **JSON (`.json`)** | Python `json` validator | Validated structure serialized cleanly |
| **Text (`.txt`)** | Native UTF-8 Reader | Paragraph segments with null-byte rejection |

### 3.4 Structure-Aware Chunking
[`StructureAwareChunker`](file:///home/abdelrahman/me/harness-forge/backend/app/modules/knowledge_base/chunker.py#L16) implements recursive splitting:
1. Splits along structural boundaries: Headings $\rightarrow$ Paragraphs (`\n\n`) $\rightarrow$ Sentences (`. `) $\rightarrow$ Words.
2. Uses `tiktoken` (`cl100k_base` encoding) for exact token counts.
3. Preserves `chunk_overlap` tokens across adjacent chunk boundaries to retain semantic context.

---

## 4. Embedding Provider Subsystem

[`backend/app/providers/embeddings.py`](file:///home/abdelrahman/me/harness-forge/backend/app/providers/embeddings.py) provides a pluggable provider interface:

```python
class EmbeddingProvider(ABC):
    @abstractmethod
    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        pass

    @abstractmethod
    async def embed_query(self, query: str) -> list[float]:
        pass
```

### Supported Providers
1. **OpenAI (`OpenAIEmbeddingProvider`)**:
   - Models: `text-embedding-3-small` (1536d), `text-embedding-3-large` (3072d).
   - Supports batched queries up to 100 texts per request with bearer authentication.
2. **Google Gemini (`GoogleEmbeddingProvider`)**:
   - Model: `gemini-embedding-001` (768d).
   - Batched REST requests against the Google Generative Language API.
3. **Local Mock (`LocalMockEmbeddingProvider`)**:
   - Activated automatically during tests or when provider API keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`) are unset.
   - Generates deterministic, unit-normalized embeddings via cryptographic hash projections, guaranteeing fully reproducible vector distance tests without external network dependencies.

---

## 5. Background Asynchronous Ingestion (`ARQ`)

No parsing or embedding occurs inside FastAPI HTTP request handlers. Uploading or re-indexing enqueues background jobs returning `202 Accepted` immediately.

### 5.1 Dual-Mode Worker Architecture
- **Production Mode:** Managed via [ARQ](https://github.com/samuelcolvin/arq) (`arq app.workers.worker.WorkerSettings`) connected to `redis:7-alpine`.
- **In-Process Fallback Mode:** When Redis is unavailable (or during test execution), jobs run concurrently via `asyncio.create_task()` with job tracking via `wait_for_background_tasks()`.

### 5.2 Ingestion Workflow Steps
1. Transition `kb_documents.status` to `"processing"`.
2. Retrieve binary payload from `storage_key`.
3. Parse document into structured sections via `DocumentParser`.
4. Split text into overlapping segments via `StructureAwareChunker`.
5. Embed chunks in batches of 50–100 via `EmbeddingProvider`.
6. Bulk insert all `KBChunk` records and update `tsv = to_tsvector('english', content)`.
7. Update `kb_documents`: `status="indexed"`, `chunk_count`, `token_count`, `indexed_at=now()`.
8. Call `record_activity(event="indexed", auditable_type="KBDocument")`.
9. On error: Update `status="failed"`, record `error_message`, and log failure.

### 5.3 Background Re-indexing Cascade
When an agent's `embedding_model_id`, `chunk_size`, or `chunk_overlap` is updated:
1. `KnowledgeBaseService.update_knowledge_base()` detects the configuration change.
2. Marks all existing documents for that agent as `status="pending"`.
3. Deletes existing `kb_chunks` for that Knowledge Base.
4. Enqueues a `reindex_knowledge_base_task` job to re-process all documents asynchronously.

---

## 6. Hybrid Retrieval Engine & Reciprocal Rank Fusion

[`RetrievalService.hybrid_search()`](file:///home/abdelrahman/me/harness-forge/backend/app/modules/knowledge_base/retrieval.py#L137) fuses dense semantic vector search with sparse lexical full-text search:

```mermaid
flowchart LR
    Query["Search Query"] --> VectorEmbed["Embed Query via EmbeddingProvider"]
    Query --> FTSParse["Generate plainto_tsquery('english', query)"]
    
    VectorEmbed --> DenseSearch["Dense Cosine Search (pgvector <=>)"]
    FTSParse --> SparseSearch["Sparse Lexical Search (ts_rank_cd)"]
    
    DenseSearch --> RankDense["Dense Candidates & Ranks"]
    SparseSearch --> RankSparse["Sparse Candidates & Ranks"]
    
    RankDense --> RRF["Reciprocal Rank Fusion (RRF)"]
    RankSparse --> RRF
    
    RRF --> TopK["Top-K Fused Chunks + Citations"]
```

### 6.1 Dense Vector Search
Uses pgvector's cosine distance operator (`<=>`):
```sql
SELECT id, document_id, content, token_count, metadata_json,
       (embedding <=> :query_vector) AS cosine_distance
FROM kb_chunks
WHERE tenant_id = :tenant_id AND agent_id = :agent_id AND deleted_at IS NULL
ORDER BY cosine_distance ASC
LIMIT :candidate_pool;
```

### 6.2 Sparse Full-Text Search
Uses PostgreSQL Cover Density ranking (`ts_rank_cd`):
```sql
SELECT id, document_id, content, token_count, metadata_json,
       ts_rank_cd(tsv, plainto_tsquery('english', :query)) AS fts_score
FROM kb_chunks
WHERE tenant_id = :tenant_id AND agent_id = :agent_id AND deleted_at IS NULL
  AND tsv @@ plainto_tsquery('english', :query)
ORDER BY fts_score DESC
LIMIT :candidate_pool;
```

### 6.3 Reciprocal Rank Fusion (RRF) Scoring
Candidates from both searches are combined using weighted RRF with constant $k = 60$:

$$\text{RRF Score}(d) = \alpha \cdot \frac{1}{60 + \text{rank}_{\text{dense}}(d)} + (1 - \alpha) \cdot \frac{1}{60 + \text{rank}_{\text{sparse}}(d)}$$

Where:
- $\alpha = \text{hybrid\_alpha}$ (configurable per Knowledge Base, default $0.7$).
- If a document appears in only one candidate list, its reciprocal score for the other method defaults to $0$.

---

## 7. Agent Execution Runtime Integration

The RAG engine integrates directly into agent execution pipelines via [`AgentRuntimeRAGHook`](file:///home/abdelrahman/me/harness-forge/backend/app/runtime/rag.py#L23):

```python
class AgentRuntimeRAGHook:
    def __init__(self, retrieval_service: RetrievalService, token_budget: int = 2000):
        self.retrieval_service = retrieval_service
        self.token_budget = token_budget

    async def execute(self, agent_id: UUID, tenant_id: UUID, prompt: str) -> RAGContextResult:
        # 1. Hybrid search top candidate chunks
        # 2. Fit chunks within token budget
        # 3. Assemble formatted context block:
        #    --- RETRIEVED KNOWLEDGE BASE CONTEXT ---
        #    [Source 1: user_guide.pdf (p. 4)] ...
        # 4. Attach citation metadata to execution traces
```

---

## 8. REST API Reference

All Knowledge Base routes are mounted under `/apis/v1/agents/{agent_id}/knowledge-base` via `backend/app/api/v1/endpoints/knowledge_base.py`.

### 8.1 RBAC Permission Mapping

| Endpoint | Method | Required Permission | Allowed Roles |
| :--- | :--- | :--- | :--- |
| `/apis/v1/agents/{id}/knowledge-base` | `GET` | `knowledge_base:read` | `super_admin`, `admin`, `developer`, `project_manager`, `reviewer` |
| `/apis/v1/agents/{id}/knowledge-base` | `PUT` | `knowledge_base:manage` | `super_admin`, `admin`, `developer` |
| `/apis/v1/agents/{id}/knowledge-base/documents` | `GET` | `knowledge_base:read` | `super_admin`, `admin`, `developer`, `project_manager`, `reviewer` |
| `/apis/v1/agents/{id}/knowledge-base/documents` | `POST` | `knowledge_base:manage` | `super_admin`, `admin`, `developer` |
| `/apis/v1/agents/{id}/knowledge-base/documents/{doc_id}/reindex` | `POST` | `knowledge_base:manage` | `super_admin`, `admin`, `developer` |
| `/apis/v1/agents/{id}/knowledge-base/documents/{doc_id}` | `DELETE` | `knowledge_base:manage` | `super_admin`, `admin`, `developer` |
| `/apis/v1/agents/{id}/knowledge-base/query` | `POST` | `knowledge_base:query` | `super_admin`, `admin`, `developer`, `project_manager`, `reviewer` |

### 8.2 Endpoints

#### 1. Retrieve Knowledge Base Config & KPIs
```http
GET /apis/v1/agents/{agent_id}/knowledge-base
```
**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "id": "2d94cfc6-94be-4f51-b844-4f815b138676",
    "agent_id": "4e724a25-e0cb-469b-8da8-1c9f2bcf0d18",
    "embedding_model_id": "f8a7e0d3-3560-4966-9b5a-8b16bbd58434",
    "embedding_dimensions": 1536,
    "chunk_size": 600,
    "chunk_overlap": 80,
    "top_k": 5,
    "hybrid_alpha": 0.7,
    "kpi_stats": {
      "total_documents": 12,
      "indexed_documents": 11,
      "pending_documents": 0,
      "failed_documents": 1,
      "total_chunks": 420,
      "total_tokens": 182400,
      "health_percentage": 91.7
    }
  }
}
```

#### 2. Attach Documents
```http
POST /apis/v1/agents/{agent_id}/knowledge-base/documents
Content-Type: application/json

{
  "media_file_ids": ["c3482a20-3ea8-4bb9-9238-76504a74288b"]
}
```
**Response (`202 Accepted`):**
```json
{
  "status": "success",
  "data": [
    {
      "document_id": "b3f07a72-7476-4d57-9cc9-58b9f36f6e52",
      "media_file_id": "c3482a20-3ea8-4bb9-9238-76504a74288b",
      "status": "pending",
      "message": "Enqueued for asynchronous indexing"
    }
  ]
}
```

#### 3. Test Retrieval Simulation
```http
POST /apis/v1/agents/{agent_id}/knowledge-base/query
Content-Type: application/json

{
  "query": "How do tenant isolation boundaries work?",
  "top_k": 3,
  "hybrid_alpha": 0.7
}
```
**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "query": "How do tenant isolation boundaries work?",
    "top_k": 3,
    "hybrid_alpha": 0.7,
    "latency_ms": 14.8,
    "total_candidates": 18,
    "chunks": [
      {
        "chunk_id": "50c25d81-8051-41f6-a81d-b6a22b7bcbe8",
        "document_id": "b3f07a72-7476-4d57-9cc9-58b9f36f6e52",
        "content": "Tenant isolation is enforced via database-per-tenant separation...",
        "token_count": 210,
        "rrf_score": 0.0328,
        "dense_rank": 1,
        "sparse_rank": 2,
        "file_name": "architecture_overview.pdf",
        "page": 4,
        "section": "Multi-Tenant Isolation"
      }
    ]
  }
}
```

---

## 9. Frontend UI/UX Architecture

The frontend implementation resides in `frontend/src/features/knowledge-base/` and adheres strictly to the conventions in `.skills/dashboard-ui/SKILL.md`:

```
frontend/src/
├── app/(app)/dashboard/agents/
│   ├── page.tsx                             # Agents DataTable with "Manage KB" action button
│   └── [id]/page.tsx                        # Agent Studio (Knowledge Base, Overview, Settings tabs)
└── features/knowledge-base/
    ├── types.ts                             # Strong TypeScript interfaces
    ├── api.ts                               # API client wrappers
    ├── kpi-summary.tsx                      # 4 KPI cards with 36-segmented micro-bar pills
    ├── documents-table.tsx                  # DataTable with 3s active-job auto-polling
    ├── upload-sheet.tsx                     # Multi-file drag & drop upload sheet
    ├── rag-settings-card.tsx                # RAG configuration & re-indexing confirmation
    ├── retrieval-playground-sheet.tsx       # Interactive query testing slideover
    ├── knowledge-base-tab.tsx               # Orchestrator tab component
    └── index.ts                             # Public feature exports
```

### Key UI Features
1. **36-Segmented Micro-Bar Pills:** The 4 KPI cards (`Total Documents`, `Indexed Chunks`, `Total Tokens`, `Indexing Health`) use [`SegmentedProgress`](file:///home/abdelrahman/me/harness-forge/frontend/src/components/ui/segmented-progress.tsx) with strict `tabular-nums` formatting.
2. **Active Job Polling:** The document management table polls every 3,000ms *only* while any document has status `"pending"` or `"processing"`, automatically stopping once all documents reach `"indexed"` or `"failed"`.
3. **DotmSquare4 Spinners:** Button loadings and processing badges use the signature [`DotmSquare4`](file:///home/abdelrahman/me/harness-forge/frontend/src/components/ui/dotm-square-4.tsx) micro-dot animation.
4. **Localization & RTL:** Dynamic translation via `useI18n()` using `knowledge_base.*` keys, accompanied by logical CSS (`ms-*`, `me-*`, `ps-*`, `pe-*`) and chevron flipping (`rtl:rotate-180`).

---

## 10. Verification & Quality Assurance

| Test Suite / Tool | Command | Scope | Result |
| :--- | :--- | :--- | :--- |
| **Pytest** | `uv run pytest` | Full backend test suite (RBAC, Multi-tenancy, KB API, Media, Worker) | **63 passed in 42s (100%)** |
| **Ruff** | `uv run ruff check app tests` | Code linting, imports, and formatting | **0 errors, 0 warnings** |
| **TypeScript** | `npx tsc --noEmit` | Strict type checking across Next.js frontend | **0 errors** |
| **ESLint** | `npm run lint` | Next.js and React ESLint rules | **0 warnings, 0 errors** |
| **Next.js Production Build** | `npm run build` | Route generation (`/dashboard/agents/[id]` compiled) | **Success (exit code 0)** |
