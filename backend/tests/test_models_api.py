import pytest
from httpx import AsyncClient


async def _login_headers(client: AsyncClient) -> dict[str, str]:
    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": "test@harness-forge.test", "password": "Password123!"},
        headers={"Host": "demo.harness-forge.test"},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    return {
        "Host": "demo.harness-forge.test",
        "Authorization": f"Bearer {token}",
    }


@pytest.mark.asyncio
async def test_list_models_pagination_10_by_10(client: AsyncClient):
    headers = await _login_headers(client)

    # Page 1
    res1 = await client.get("/apis/v1/models?page=1&per_page=10", headers=headers)
    assert res1.status_code == 200
    body1 = res1.json()
    assert body1["status"] == "success"
    assert len(body1["data"]) == 10
    assert body1["meta"]["current_page"] == 1
    assert body1["meta"]["per_page"] == 10
    assert body1["meta"]["total"] >= 80

    page1_ids = [m["model_id"] for m in body1["data"]]

    # Page 2
    res2 = await client.get("/apis/v1/models?page=2&per_page=10", headers=headers)
    assert res2.status_code == 200
    body2 = res2.json()
    assert len(body2["data"]) == 10
    assert body2["meta"]["current_page"] == 2

    page2_ids = [m["model_id"] for m in body2["data"]]

    # Disjoint pages
    assert set(page1_ids).isdisjoint(set(page2_ids))


@pytest.mark.asyncio
async def test_search_and_filter_models(client: AsyncClient):
    headers = await _login_headers(client)

    # Search for claude
    res = await client.get("/apis/v1/models?search=claude&page=1&per_page=10", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert len(body["data"]) > 0
    for m in body["data"]:
        assert "claude" in m["model_id"].lower() or "claude" in m["name"].lower()

    # Filter by provider
    res_p = await client.get("/apis/v1/models?provider=Anthropic&page=1&per_page=10", headers=headers)
    assert res_p.status_code == 200
    body_p = res_p.json()
    assert len(body_p["data"]) > 0
    for m in body_p["data"]:
        assert m["provider"].lower() == "anthropic"


@pytest.mark.asyncio
async def test_get_single_model(client: AsyncClient):
    headers = await _login_headers(client)

    res = await client.get("/apis/v1/models/gpt-4o", headers=headers)
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["model_id"] == "gpt-4o"
    assert data["provider"] == "OpenAI"

    # Non-existent
    res_404 = await client.get("/apis/v1/models/non-existent-xyz", headers=headers)
    assert res_404.status_code == 404


@pytest.mark.asyncio
async def test_legacy_path_models_returns_404(client: AsyncClient):
    headers = await _login_headers(client)
    res = await client.get("/api/v1/models", headers=headers)
    assert res.status_code == 404
