import asyncio
import io
import uuid
import zipfile

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.core.security import hash_password
from app.modules.agents.models import Agent
from app.modules.knowledge_base.chunker import StructureAwareChunker
from app.modules.knowledge_base.parser import ParsedSection
from app.modules.media.validation import detect_mime_from_bytes, validate_file
from app.modules.memberships.models import Membership, User
from app.modules.tenants.models import Tenant
from app.providers.embeddings import LocalMockEmbeddingProvider
from app.runtime.rag import AgentRuntimeRAGHook
from app.security.permissions import Permission, RoleEnum, resolve_permissions
from tests.conftest import TestingSessionLocal


async def _get_headers_for_role(client: AsyncClient, role: str) -> dict[str, str]:
    email = f"{role}-kb-test@harness-forge.test"
    async with TestingSessionLocal() as session:
        stmt = select(User).where(User.email == email)
        user = (await session.execute(stmt)).scalar_one_or_none()
        if not user:
            t_stmt = select(Tenant).where(Tenant.slug == "demo")
            tenant = (await session.execute(t_stmt)).scalar_one()
            user = User(
                id=uuid.uuid4(),
                email=email,
                full_name=f"{role.capitalize()} Tester",
                hashed_password=hash_password("Password123!"),
                is_active=True,
                is_super_admin=(role == "super_admin"),
            )
            session.add(user)
            await session.flush()
            session.add(
                Membership(
                    id=uuid.uuid4(),
                    user_id=user.id,
                    tenant_id=tenant.id,
                    role=role,
                )
            )
            await session.commit()

    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": email, "password": "Password123!"},
        headers={"Host": "demo.harness-forge.test"},
    )
    assert res.status_code == 200, res.text
    token = res.json()["data"]["access_token"]
    return {
        "Host": "demo.harness-forge.test",
        "Authorization": f"Bearer {token}",
    }


@pytest_asyncio.fixture
async def sample_agent():
    async with TestingSessionLocal() as session:
        t = (await session.execute(select(Tenant).where(Tenant.slug == "demo"))).scalar_one()
        agent = Agent(
            id=uuid.uuid4(),
            tenant_id=t.id,
            name="Support Bot",
            role="Customer Support",
            model="gpt-4o",
            status="active",
        )
        session.add(agent)
        await session.commit()
        return agent


# -----------------------------------------------------------------------------
# 1. RBAC Matrix Tests
# -----------------------------------------------------------------------------
def test_rbac_resolution_matrix():
    super_admin_perms = resolve_permissions(RoleEnum.SUPER_ADMIN, is_super_admin=True)
    admin_perms = resolve_permissions(RoleEnum.ADMIN)
    dev_perms = resolve_permissions(RoleEnum.DEVELOPER)
    pm_perms = resolve_permissions(RoleEnum.PROJECT_MANAGER)
    reviewer_perms = resolve_permissions(RoleEnum.REVIEWER)

    # Super Admin, Admin, Developer must have all 3
    for p in (Permission.KNOWLEDGE_BASE_READ, Permission.KNOWLEDGE_BASE_MANAGE, Permission.KNOWLEDGE_BASE_QUERY):
        assert p in super_admin_perms
        assert p in admin_perms
        assert p in dev_perms

    # Project Manager & Reviewer have read and query, but NOT manage
    assert Permission.KNOWLEDGE_BASE_READ in pm_perms
    assert Permission.KNOWLEDGE_BASE_QUERY in pm_perms
    assert Permission.KNOWLEDGE_BASE_MANAGE not in pm_perms

    assert Permission.KNOWLEDGE_BASE_READ in reviewer_perms
    assert Permission.KNOWLEDGE_BASE_QUERY in reviewer_perms
    assert Permission.KNOWLEDGE_BASE_MANAGE not in reviewer_perms


@pytest.mark.asyncio
async def test_endpoint_rbac_guarding(client: AsyncClient, sample_agent: Agent):
    agent_id = str(sample_agent.id)

    admin_h = await _get_headers_for_role(client, "admin")
    dev_h = await _get_headers_for_role(client, "developer")
    pm_h = await _get_headers_for_role(client, "project_manager")
    rev_h = await _get_headers_for_role(client, "reviewer")

    # Admin: read and update KB
    res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base", headers=admin_h)
    assert res.status_code == 200

    # Developer: read and update KB
    res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base", headers=dev_h)
    assert res.status_code == 200

    res = await client.put(
        f"/apis/v1/agents/{agent_id}/knowledge-base",
        json={"chunk_size": 500},
        headers=dev_h,
    )
    assert res.status_code == 200
    assert res.json()["data"]["chunk_size"] == 500

    # Project Manager: can read, but CANNOT update settings (403)
    res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base", headers=pm_h)
    assert res.status_code == 200

    res = await client.put(
        f"/apis/v1/agents/{agent_id}/knowledge-base",
        json={"chunk_size": 550},
        headers=pm_h,
    )
    assert res.status_code == 403

    # Reviewer: can read, but CANNOT update settings (403)
    res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base", headers=rev_h)
    assert res.status_code == 200

    res = await client.put(
        f"/apis/v1/agents/{agent_id}/knowledge-base",
        json={"chunk_size": 550},
        headers=rev_h,
    )
    assert res.status_code == 403


# -----------------------------------------------------------------------------
# 2. Media Validation Extension Tests
# -----------------------------------------------------------------------------
def test_media_validation_extended_formats():
    # PDF
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    assert detect_mime_from_bytes(pdf_bytes, "doc.pdf") == "application/pdf"

    # DOCX (zip with word/document.xml)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("word/document.xml", "<xml></xml>")
    docx_bytes = buf.getvalue()
    expected_docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    assert detect_mime_from_bytes(docx_bytes, "doc.docx") == expected_docx

    # Markdown
    md_bytes = b"# Heading\n\nThis is a markdown document."
    assert detect_mime_from_bytes(md_bytes, "notes.md") == "text/markdown"
    ext, mime, _ = validate_file(md_bytes, "notes.md")
    assert ext == "md"
    assert mime == "text/markdown"

    # JSON
    json_bytes = b'{"key": "value", "count": 42}'
    assert detect_mime_from_bytes(json_bytes, "data.json") == "application/json"
    ext, mime, _ = validate_file(json_bytes, "data.json")
    assert ext == "json"
    assert mime == "application/json"

    # CSV
    csv_bytes = b"id,name\n1,alpha\n2,beta\n"
    assert detect_mime_from_bytes(csv_bytes, "table.csv") == "text/csv"

    # Rejection of disguised binary with null bytes in .md
    bad_md = b"# Bad\x00Binary\x00Disguised"
    assert detect_mime_from_bytes(bad_md, "bad.md") is None


# -----------------------------------------------------------------------------
# 3. Document Attachment & Deduplication Tests
# -----------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_attach_documents_and_deduplication(client: AsyncClient, sample_agent: Agent):
    admin_h = await _get_headers_for_role(client, "admin")
    agent_id = str(sample_agent.id)

    # 1. Upload private media file
    file_content = b"# Architecture Overview\n\nHarnessForge uses multi-tenancy and RAG."
    res = await client.post(
        "/apis/v1/media/upload",
        files={"file": ("architecture.md", file_content, "text/markdown")},
        data={"access_level": "private", "folder": "knowledge"},
        headers=admin_h,
    )
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # 2. Attach media file to agent's Knowledge Base
    res = await client.post(
        f"/apis/v1/agents/{agent_id}/knowledge-base/documents",
        json={"media_file_id": media_id},
        headers=admin_h,
    )
    assert res.status_code == 202
    results = res.json()["data"]
    assert len(results) == 1
    assert results[0]["status"] == "pending"

    # 3. Attempt to attach duplicate file (same checksum)
    res_dup = await client.post(
        f"/apis/v1/agents/{agent_id}/knowledge-base/documents",
        json={"media_file_id": media_id},
        headers=admin_h,
    )
    assert res_dup.status_code == 202
    dup_results = res_dup.json()["data"]
    assert dup_results[0]["status"] == "already_indexed"

    # Allow background ingestion task to complete cleanly
    for _ in range(30):
        await asyncio.sleep(0.1)
        doc_res = await client.get(
            f"/apis/v1/agents/{agent_id}/knowledge-base/documents",
            headers=admin_h,
        )
        items = doc_res.json()["data"]
        if items and items[0]["status"] in ("indexed", "failed"):
            break


# -----------------------------------------------------------------------------
# 4. Chunking, Embedding & Hybrid Retrieval Tests
# -----------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_chunker_and_mock_embeddings():
    sections = [
        ParsedSection(text="# Overview\n\nHarnessForge RAG engine operates with pgvector.", page=1, section="Overview"),
        ParsedSection(
            text="## Ingestion\n\nWorkers chunk documents into vector representations.",
            page=1,
            section="Ingestion",
        ),
    ]
    chunker = StructureAwareChunker(chunk_size=100, chunk_overlap=20)
    chunks = chunker.chunk_sections(sections, "manual.md", "hash123")
    assert len(chunks) >= 2
    assert chunks[0].metadata["file_name"] == "manual.md"
    assert chunks[0].metadata["section"] == "Overview"

    embedder = LocalMockEmbeddingProvider(dimensions=768)
    vecs = await embedder.embed_texts([chunks[0].content, chunks[1].content])
    assert len(vecs) == 2
    assert len(vecs[0]) == 768
    # L2 norm check
    import math
    norm = math.sqrt(sum(x * x for x in vecs[0]))
    assert abs(norm - 1.0) < 1e-4


@pytest.mark.asyncio
async def test_retrieval_query_and_rag_hook(client: AsyncClient, sample_agent: Agent):
    admin_h = await _get_headers_for_role(client, "admin")
    agent_id = str(sample_agent.id)

    # Upload document
    doc_text = b"# User Guide\n\nAuthentication requires JWT bearer tokens. Passwords use bcrypt hashing."
    res = await client.post(
        "/apis/v1/media/upload",
        files={"file": ("guide.md", doc_text, "text/markdown")},
        data={"access_level": "private"},
        headers=admin_h,
    )
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # Attach document
    res = await client.post(
        f"/apis/v1/agents/{agent_id}/knowledge-base/documents",
        json={"media_file_id": media_id},
        headers=admin_h,
    )
    assert res.status_code == 202

    # Wait for async background ingestion to complete
    for _ in range(30):
        await asyncio.sleep(0.1)
        doc_res = await client.get(
            f"/apis/v1/agents/{agent_id}/knowledge-base/documents",
            headers=admin_h,
        )
        items = doc_res.json()["data"]
        if items and items[0]["status"] == "indexed":
            break
    assert items and items[0]["status"] == "indexed", f"Document failed or pending: {items[0] if items else 'no items'}"
    assert items[0]["embedding_model_name"] is not None
    res = await client.post(
        f"/apis/v1/agents/{agent_id}/knowledge-base/query",
        json={"query": "How does authentication work?", "top_k": 3},
        headers=admin_h,
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert "latency_ms" in data
    assert "chunks" in data
    assert data["top_k"] == 3

    # Test AgentRuntimeRAGHook directly
    async with TestingSessionLocal() as session:
        t = (await session.execute(select(Tenant).where(Tenant.slug == "demo"))).scalar_one()
        rag_res = await AgentRuntimeRAGHook.retrieve_context(
            db=session,
            tenant_id=t.id,
            agent_id=sample_agent.id,
            user_prompt="Explain authentication and tokens",
            max_tokens=1000,
        )
        assert rag_res.has_context is True
        assert len(rag_res.citations) > 0
        assert "guide.md" in rag_res.context_prompt


# -----------------------------------------------------------------------------
# 5. Tenant Isolation Test
# -----------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_tenant_isolation(client: AsyncClient, sample_agent: Agent):
    # Create Tenant B and Tenant B User
    tenant_b_id = uuid.uuid4()
    b_email = "owner@tenant-b.test"
    async with TestingSessionLocal() as session:
        tb = Tenant(
            id=tenant_b_id,
            name="Tenant B",
            slug="tenant-b",
            database="harnessforge_demo",
            plan="starter",
            is_active=True,
            settings={},
        )
        session.add(tb)
        u_b = User(
            id=uuid.uuid4(),
            email=b_email,
            full_name="Tenant B Owner",
            hashed_password=hash_password("Password123!"),
            is_active=True,
            is_super_admin=False,
        )
        session.add(u_b)
        await session.flush()
        session.add(Membership(id=uuid.uuid4(), user_id=u_b.id, tenant_id=tb.id, role="admin"))
        await session.commit()

    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": b_email, "password": "Password123!"},
        headers={"Host": "tenant-b.harness-forge.test"},
    )
    assert res.status_code == 200
    token_b = res.json()["data"]["access_token"]
    headers_b = {
        "Host": "tenant-b.harness-forge.test",
        "Authorization": f"Bearer {token_b}",
    }

    # Attempting to access Tenant A's agent from Tenant B must fail (404 agent not found in tenant B)
    res = await client.get(
        f"/apis/v1/agents/{sample_agent.id}/knowledge-base",
        headers=headers_b,
    )
    assert res.status_code == 404
