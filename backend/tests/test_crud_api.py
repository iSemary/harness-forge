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
async def test_auth_me_envelope_and_permissions(client: AsyncClient):
    headers = await _login_headers(client)
    res = await client.get("/apis/v1/auth/me", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "success"
    assert body["data"]["email"] == "test@harness-forge.test"
    assert body["data"]["role"] == "admin"
    assert "projects:create" in body["data"]["permissions"]


@pytest.mark.asyncio
async def test_validation_error_envelope(client: AsyncClient):
    headers = await _login_headers(client)
    res = await client.post("/apis/v1/projects", json={}, headers=headers)
    assert res.status_code == 422
    body = res.json()
    assert body["status"] == "error"
    assert body["data"] is None
    assert body["message"] == "Validation failed"
    assert "name" in body["errors"]


@pytest.mark.asyncio
async def test_projects_crud_soft_delete_restore_force_and_query(client: AsyncClient):
    headers = await _login_headers(client)

    # Create 2 projects
    p1 = await client.post(
        "/apis/v1/projects",
        json={"name": "Alpha Bot", "slug": "alpha-bot", "environment": "production", "status": "active"},
        headers=headers,
    )
    assert p1.status_code == 201
    p1_id = p1.json()["data"]["id"]

    p2 = await client.post(
        "/apis/v1/projects",
        json={"name": "Beta Bot", "slug": "beta-bot", "environment": "staging", "status": "paused"},
        headers=headers,
    )
    assert p2.status_code == 201
    p2_id = p2.json()["data"]["id"]

    # List + search + filter + pagination meta
    res = await client.get(
        "/apis/v1/projects?search=Alpha&status=active&page=1&per_page=10&sort_by=name&sort_direction=asc",
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "success"
    assert body["meta"]["total"] == 1
    assert body["data"][0]["name"] == "Alpha Bot"

    # Update
    upd = await client.put(
        f"/apis/v1/projects/{p1_id}",
        json={"name": "Alpha Bot v2"},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["data"]["name"] == "Alpha Bot v2"

    # Activity logs recorded
    logs = await client.get(
        f"/apis/v1/activity-logs?auditable_type=Project&auditable_id={p1_id}",
        headers=headers,
    )
    assert logs.status_code == 200
    assert len(logs.json()["data"]) >= 2

    # Force delete before soft-delete must return 422
    force_early = await client.delete(f"/apis/v1/projects/{p1_id}/force", headers=headers)
    assert force_early.status_code == 422

    # Soft delete
    d = await client.delete(f"/apis/v1/projects/{p1_id}", headers=headers)
    assert d.status_code == 200

    # Trashed=only shows deleted record
    trashed = await client.get("/apis/v1/projects?trashed=only", headers=headers)
    assert trashed.json()["meta"]["total"] == 1
    assert trashed.json()["data"][0]["id"] == p1_id

    # Restore
    restored = await client.post(f"/apis/v1/projects/{p1_id}/restore", headers=headers)
    assert restored.status_code == 200
    assert restored.json()["data"]["deleted_at"] is None

    # Bulk delete
    bulk = await client.post(
        "/apis/v1/projects/bulk-delete",
        json={"ids": [p1_id, p2_id]},
        headers=headers,
    )
    assert bulk.status_code == 200

    # Force delete after soft delete succeeds
    force_ok = await client.delete(f"/apis/v1/projects/{p1_id}/force", headers=headers)
    assert force_ok.status_code == 200


@pytest.mark.asyncio
async def test_settings_and_notifications(client: AsyncClient):
    headers = await _login_headers(client)

    put_res = await client.put(
        "/apis/v1/settings",
        json={"settings": {"default_model": "claude-3-7-sonnet"}},
        headers=headers,
    )
    assert put_res.status_code == 200
    assert put_res.json()["data"]["default_model"] == "claude-3-7-sonnet"

    get_res = await client.get("/apis/v1/settings", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["data"]["default_model"] == "claude-3-7-sonnet"

    notif_res = await client.get("/apis/v1/notifications", headers=headers)
    assert notif_res.status_code == 200
    assert notif_res.json()["status"] == "success"
