import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.modules.agents.models import Agent
from app.modules.executions.models import Execution
from app.modules.knowledge_base.retrieval import RetrievedChunk
from app.modules.playground.domain.entities import (
    SmartRAGGatePolicy,
)
from app.modules.playground.infrastructure.models import PlaygroundMessage
from app.modules.tenants.models import Tenant
from app.providers.llm import (
    LLMMessage,
    LLMProviderRegistry,
    LLMRequest,
    LocalSimulatedRAGAdapter,
)
from tests.conftest import TestingSessionLocal


@pytest.mark.asyncio
async def test_smart_rag_gate_policy_domain():
    # 1. Casual greetings skip RAG in auto mode
    greetings = ["hi", "hello", "hey", "Good morning!", "thanks", "ok"]
    for g in greetings:
        should_ret, reason = SmartRAGGatePolicy.should_attempt_retrieval(g, "auto")
        assert not should_ret
        assert "Casual greeting" in reason

    # 2. Informational queries trigger RAG in auto mode
    queries = [
        "How do I configure OAuth providers?",
        "What are the system requirements for deployment?",
        "Explain the RBAC permission hierarchy.",
    ]
    for q in queries:
        should_ret, reason = SmartRAGGatePolicy.should_attempt_retrieval(q, "auto")
        assert should_ret
        assert "Relevant query" in reason

    # 3. Mode 'off' always disables
    should_ret, reason = SmartRAGGatePolicy.should_attempt_retrieval("How to configure OAuth?", "off")
    assert not should_ret
    assert "disabled" in reason

    # 4. Mode 'always' always triggers, even for 'hi'
    should_ret, reason = SmartRAGGatePolicy.should_attempt_retrieval("hi", "always")
    assert should_ret
    assert "always" in reason

    # 5. Chunk filtering
    dummy_chunks = [
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=uuid.uuid4(),
            content="Relevant info",
            token_count=20,
            rrf_score=0.03,
            dense_rank=1,
            sparse_rank=1,
            metadata={},
            file_name="guide.pdf",
            page=1,
            section="Auth",
            dense_similarity=0.82,
        ),
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=uuid.uuid4(),
            content="Unrelated noise",
            token_count=15,
            rrf_score=0.001,
            dense_rank=15,
            sparse_rank=None,
            metadata={},
            file_name="misc.txt",
            page=None,
            section=None,
            dense_similarity=0.12,
        ),
    ]

    is_rel, f_reason, filtered = SmartRAGGatePolicy.filter_relevant_chunks(
        dummy_chunks, rag_mode="auto", min_similarity=0.25
    )
    assert is_rel
    assert len(filtered) == 1
    assert filtered[0].file_name == "guide.pdf"


@pytest.mark.asyncio
async def test_llm_registry_and_simulated_adapter():
    adapter, key, mode = LLMProviderRegistry.resolve_adapter(None, "gpt-4o")
    assert isinstance(adapter, LocalSimulatedRAGAdapter)
    assert key is None
    assert mode == "simulated"

    # Test simulated streaming with RAG context
    req = LLMRequest(
        model_id="gpt-4o",
        messages=[
            LLMMessage(
                role="system",
                content=(
                    "You are a helpful assistant.\n\n"
                    "Relevant Knowledge Base Context:\n"
                    "[1] Source: manual.pdf (p. 3)\n"
                    "Configuring SSO requires SAML 2.0 metadata."
                ),
            ),
            LLMMessage(role="user", content="How do I configure SSO?"),
        ],
    )

    chunks = []
    async for chunk in adapter.stream_chat(req):
        chunks.append(chunk)

    full_text = "".join(c.delta for c in chunks)
    assert len(chunks) > 0
    assert "[1]" in full_text
    assert chunks[-1].provider_mode == "simulated"
    assert chunks[-1].completion_tokens > 0


@pytest.mark.asyncio
async def test_playground_api_full_flow(client: AsyncClient):
    # 1. Login to get token
    login_resp = await client.post(
        "/apis/v1/auth/login",
        json={"email": "test@harness-forge.test", "password": "Password123!"},
        headers={"Host": "demo.harness-forge.test"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    auth_headers = {
        "Authorization": f"Bearer {token}",
        "Host": "demo.harness-forge.test",
        "X-Tenant-Slug": "demo",
    }

    # 2. Create test Agent in DB
    async with TestingSessionLocal() as session:
        t_stmt = select(Tenant).where(Tenant.slug == "demo")
        tenant = (await session.execute(t_stmt)).scalar_one()

        agent = Agent(
            tenant_id=tenant.id,
            name="Documentation Assistant",
            role="Docs Expert",
            model="gpt-4o",
            temperature=0.3,
            system_prompt="You are a specialized developer docs agent.",
        )
        session.add(agent)
        await session.commit()
        await session.refresh(agent)
        agent_id = str(agent.id)

    # 3. List sessions initially
    list_resp = await client.get(
        f"/apis/v1/agents/{agent_id}/playground/sessions",
        headers=auth_headers,
    )
    assert list_resp.status_code == 200
    assert list_resp.json()["data"] == []

    # 4. Create session
    create_resp = await client.post(
        f"/apis/v1/agents/{agent_id}/playground/sessions",
        headers=auth_headers,
        json={"title": "Test Session", "config_json": {"rag_mode": "auto"}},
    )
    assert create_resp.status_code == 200
    session_data = create_resp.json()["data"]
    session_id = session_data["id"]
    assert session_data["title"] == "Test Session"

    # 5. Get session details
    detail_resp = await client.get(
        f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}",
        headers=auth_headers,
    )
    assert detail_resp.status_code == 200
    assert detail_resp.json()["data"]["messages"] == []

    # 6. Stream a playground turn (Small talk / greeting -> RAG skipped)
    turn_resp = await client.post(
        f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}/turns/stream",
        headers=auth_headers,
        json={
            "prompt": "Hello there!",
            "rag_mode": "auto",
        },
    )
    assert turn_resp.status_code == 200
    assert "text/event-stream" in turn_resp.headers["content-type"]
    body_text = turn_resp.text
    assert "event': 'metadata'" in body_text or '"event": "metadata"' in body_text
    assert "event': 'done'" in body_text or '"event": "done"' in body_text

    # 7. Verify messages and execution were persisted
    async with TestingSessionLocal() as session:
        msg_stmt = (
            select(PlaygroundMessage)
            .where(PlaygroundMessage.session_id == uuid.UUID(session_id))
            .order_by(PlaygroundMessage.created_at.asc())
        )
        messages = list((await session.execute(msg_stmt)).scalars().all())
        assert len(messages) == 2
        assert messages[0].role == "user"
        assert messages[0].content == "Hello there!"
        assert messages[1].role == "assistant"
        assert messages[1].execution_id is not None

        # Verify execution record
        exec_stmt = select(Execution).where(Execution.id == messages[1].execution_id)
        exec_row = (await session.execute(exec_stmt)).scalar_one()
        assert exec_row.trigger_type == "playground"
        assert exec_row.status == "completed"

    # 8. Save overrides back to Agent
    save_resp = await client.post(
        f"/apis/v1/agents/{agent_id}/playground/save-overrides",
        headers=auth_headers,
        json={
            "model": "gpt-4o-mini",
            "temperature": 0.5,
            "system_prompt": "Updated agent prompt from playground studio.",
        },
    )
    assert save_resp.status_code == 200
    save_data = save_resp.json()["data"]
    assert save_data["model"] == "gpt-4o-mini"
    assert save_data["temperature"] == 0.5

    async with TestingSessionLocal() as session:
        updated_agent = await session.get(Agent, uuid.UUID(agent_id))
        assert updated_agent.model == "gpt-4o-mini"
        assert updated_agent.system_prompt == "Updated agent prompt from playground studio."

    # 9. Clear messages
    clear_resp = await client.post(
        f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}/clear",
        headers=auth_headers,
    )
    assert clear_resp.status_code == 200
    assert clear_resp.json()["data"]["cleared_count"] == 2

    # 10. Delete session
    del_resp = await client.delete(
        f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}",
        headers=auth_headers,
    )
    assert del_resp.status_code == 200


@pytest.mark.asyncio
async def test_playground_rbac_unauthorized(client: AsyncClient):
    # Unauthenticated requests must be rejected with 401
    random_agent = str(uuid.uuid4())
    res = await client.get(
        f"/apis/v1/agents/{random_agent}/playground/sessions",
        headers={"Host": "demo.harness-forge.test"},
    )
    assert res.status_code == 401
