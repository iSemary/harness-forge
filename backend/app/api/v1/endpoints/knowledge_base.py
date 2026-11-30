import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.protected_databases import generate_tenant_db_name
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated, api_success
from app.modules.knowledge_base.retrieval import RetrievalService
from app.modules.knowledge_base.schemas import (
    KBDocumentCreate,
    KBQueryRequest,
    KBQueryResponse,
    KnowledgeBaseUpdate,
    RetrievedChunkResponse,
)
from app.modules.knowledge_base.service import KnowledgeBaseService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


def _get_tenant_db_name(actor: CurrentActor) -> str:
    if actor.tenant_slug:
        if actor.tenant_slug == "demo":
            return "harnessforge_demo"
        return generate_tenant_db_name(actor.tenant_slug)
    return "harnessforge_demo"


@router.get("")
async def get_knowledge_base(
    agent_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Get or initialize the Knowledge Base configuration and KPI statistics for an agent.
    Guarded by 'knowledge_base:read'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    try:
        kb_resp = await KnowledgeBaseService.get_or_create_kb(
            db=db,
            tenant_id=actor.tenant_id,
            agent_id=agent_id,
            actor_email=actor.email,
        )
        return api_success(data=kb_resp.model_dump(mode="json"))
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err)) from err


@router.put("")
async def update_knowledge_base(
    agent_id: uuid.UUID,
    payload: KnowledgeBaseUpdate,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Update Knowledge Base settings (embedding model, dimensions, chunking params).
    Automatically triggers a background re-indexing job if model or chunking params changed.
    Guarded by 'knowledge_base:manage'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    tenant_db_name = _get_tenant_db_name(actor)
    try:
        updated = await KnowledgeBaseService.update_kb(
            db=db,
            tenant_id=actor.tenant_id,
            agent_id=agent_id,
            data=payload,
            actor_email=actor.email,
            tenant_db_name=tenant_db_name,
        )
        return api_success(
            data=updated.model_dump(mode="json"),
            message="Knowledge base settings updated successfully.",
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err)) from err


@router.get("/documents")
async def list_documents(
    agent_id: uuid.UUID,
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    List paginated documents belonging to this agent's Knowledge Base.
    Supports filtering by status, search, and soft-deleted records.
    Guarded by 'knowledge_base:read'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    items, total = await KnowledgeBaseService.list_documents(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        params=params,
    )
    data = [item.model_dump(mode="json") for item in items]
    return api_paginated(items=data, total=total, page=params.page, per_page=params.per_page)


@router.post("/documents", status_code=status.HTTP_202_ACCEPTED)
async def attach_documents(
    agent_id: uuid.UUID,
    payload: KBDocumentCreate,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Attaches one or more uploaded private media files to the Knowledge Base with SHA-256 deduplication.
    Enqueues background parsing, chunking, and embedding pipeline (202 Accepted).
    Guarded by 'knowledge_base:manage'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    media_ids = payload.media_file_ids or ([payload.media_file_id] if payload.media_file_id else [])
    if not media_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Either media_file_id or media_file_ids must be provided.",
        )

    tenant_db_name = _get_tenant_db_name(actor)
    try:
        results = await KnowledgeBaseService.attach_documents(
            db=db,
            tenant_id=actor.tenant_id,
            agent_id=agent_id,
            media_file_ids=media_ids,
            actor_email=actor.email,
            tenant_db_name=tenant_db_name,
        )
        return api_success(
            data=results,
            status_code=status.HTTP_202_ACCEPTED,
            message="Documents attached and enqueued for ingestion.",
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err)) from err


@router.post("/documents/{doc_id}/reindex", status_code=status.HTTP_202_ACCEPTED)
async def reindex_document(
    agent_id: uuid.UUID,
    doc_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Triggers re-indexing for an existing document.
    Guarded by 'knowledge_base:manage'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    tenant_db_name = _get_tenant_db_name(actor)
    try:
        res = await KnowledgeBaseService.reindex_document(
            db=db,
            tenant_id=actor.tenant_id,
            agent_id=agent_id,
            document_id=doc_id,
            actor_email=actor.email,
            tenant_db_name=tenant_db_name,
        )
        return api_success(
            data=res,
            status_code=status.HTTP_202_ACCEPTED,
            message="Document re-index enqueued.",
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err)) from err


@router.delete("/documents/{doc_id}")
async def delete_document(
    agent_id: uuid.UUID,
    doc_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Soft-deletes a document and cascades deletion to all indexed chunks.
    Guarded by 'knowledge_base:manage'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    try:
        await KnowledgeBaseService.delete_document(
            db=db,
            tenant_id=actor.tenant_id,
            agent_id=agent_id,
            document_id=doc_id,
            actor_email=actor.email,
        )
        return api_success(message="Document deleted successfully.")
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err)) from err


@router.post("/query")
async def query_knowledge_base(
    agent_id: uuid.UUID,
    payload: KBQueryRequest,
    actor: CurrentActor = Depends(require_permission(Permission.KNOWLEDGE_BASE_QUERY)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Retrieval Playground endpoint executing Hybrid RRF search over agent's knowledge chunks.
    Returns ranked chunks with RRF scores, dense/sparse ranks, citations, and latency.
    Guarded by 'knowledge_base:query'.
    """
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required.")

    retrieval = await RetrievalService.query(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        query_text=payload.query,
        top_k=payload.top_k,
        hybrid_alpha=payload.hybrid_alpha,
    )

    chunk_dtos = [
        RetrievedChunkResponse(
            chunk_id=c.chunk_id,
            document_id=c.document_id,
            content=c.content,
            token_count=c.token_count,
            rrf_score=c.rrf_score,
            dense_rank=c.dense_rank,
            sparse_rank=c.sparse_rank,
            file_name=c.file_name,
            page=c.page,
            section=c.section,
            metadata=c.metadata,
        )
        for c in retrieval.chunks
    ]

    response = KBQueryResponse(
        query=retrieval.query,
        chunks=chunk_dtos,
        top_k=retrieval.top_k,
        hybrid_alpha=retrieval.hybrid_alpha,
        latency_ms=retrieval.latency_ms,
        total_candidates=retrieval.total_candidates,
    )

    return api_success(data=response.model_dump(mode="json"))
