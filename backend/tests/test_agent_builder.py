import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_agent_builder_copilot_and_test_runner(client: AsyncClient):
    headers = {"Host": "demo.harness-forge.test"}
    login_resp = await client.post(
        "/apis/v1/auth/login",
        json={"email": "test@harness-forge.test", "password": "Password123!"},
        headers=headers,
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    auth_headers = {**headers, "Authorization": f"Bearer {token}"}

    # 1. Copilot generates a multi-node workflow with RAG + Condition + Tool
    copilot_resp = await client.post(
        "/apis/v1/agent-builder/copilot",
        json={
            "prompt": "Build a support agent with RAG knowledge base and escalate billing issues to a webhook tool",
            "current_graph": {"nodes": [], "edges": []},
            "model": "gpt-4o",
        },
        headers=auth_headers,
    )
    assert copilot_resp.status_code == 200
    copilot_data = copilot_resp.json()["data"]
    graph = copilot_data["graph"]
    node_types = {n["type"] for n in graph["nodes"]}
    assert "trigger" in node_types
    assert "knowledge_base" in node_types
    assert "condition" in node_types
    assert "tool" in node_types
    assert "output" in node_types
    assert len(graph["edges"]) >= 4

    # 2. Create an agent and persist workflow_graph on it
    create_resp = await client.post(
        "/apis/v1/agents",
        json={
            "name": "Builder Test Agent",
            "role": "Support Specialist",
            "model": "gpt-4o",
            "status": "active",
            "temperature": 0.2,
            "workflow_graph": graph,
        },
        headers=auth_headers,
    )
    assert create_resp.status_code in (200, 201)
    agent_data = create_resp.json()["data"]
    agent_id = agent_data["id"]
    assert agent_data["workflow_graph"] is not None
    assert len(agent_data["workflow_graph"]["nodes"]) == len(graph["nodes"])

    # 3. Run workflow test on the billing branch (should execute tool, skip false branch)
    test_resp = await client.post(
        "/apis/v1/agent-builder/test",
        json={
            "agent_id": agent_id,
            "prompt": "I have a billing invoice question",
            "graph": graph,
        },
        headers=auth_headers,
    )
    assert test_resp.status_code == 200
    test_data = test_resp.json()["data"]
    assert test_data["reply"]
    traces_by_type = {t["node_type"]: t for t in test_data["traces"]}
    assert traces_by_type["trigger"]["status"] == "completed"
    assert traces_by_type["knowledge_base"]["status"] == "completed"
    assert traces_by_type["condition"]["status"] == "completed"
    assert traces_by_type["tool"]["status"] == "completed"
    # The false branch LLM should be marked skipped
    skipped_traces = [t for t in test_data["traces"] if t["status"] == "skipped"]
    assert len(skipped_traces) >= 1
