import pytest
from httpx import AsyncClient


async def _super_admin_landlord_headers(client: AsyncClient) -> dict[str, str]:
    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": "admin@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    return {
        "Host": "landlord.harness-forge.test",
        "Authorization": f"Bearer {token}",
    }


async def _regular_tenant_headers(client: AsyncClient) -> dict[str, str]:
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
async def test_landlord_login_access_control(client: AsyncClient):
    # 1. Non-super admin fails login on landlord subdomain
    bad_login = await client.post(
        "/apis/v1/auth/login",
        json={"email": "test@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    assert bad_login.status_code == 403

    # 2. Super admin succeeds on landlord subdomain
    good_login = await client.post(
        "/apis/v1/auth/login",
        json={"email": "admin@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["data"]["access_token"]

    # 3. /auth/me on landlord host shows is_landlord=True
    me_res = await client.get(
        "/apis/v1/auth/me",
        headers={"Host": "landlord.harness-forge.test", "Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    me_data = me_res.json()["data"]
    assert me_data["is_super_admin"] is True
    assert me_data["is_landlord"] is True
    assert me_data["tenant_slug"] is None


@pytest.mark.asyncio
async def test_tenants_list_hidden_from_regular_tenant_user(client: AsyncClient):
    regular_headers = await _regular_tenant_headers(client)

    # Regular tenant admin on demo.harness-forge.test cannot access tenants collection
    res = await client.get("/apis/v1/tenants", headers=regular_headers)
    assert res.status_code == 403

    # But /apis/v1/tenants/current still works
    res_curr = await client.get("/apis/v1/tenants/current", headers=regular_headers)
    assert res_curr.status_code == 200
    assert res_curr.json()["data"]["slug"] == "demo"

    # Super admin on landlord host can access /apis/v1/tenants
    landlord_headers = await _super_admin_landlord_headers(client)
    res_landlord = await client.get("/apis/v1/tenants", headers=landlord_headers)
    assert res_landlord.status_code == 200
    assert len(res_landlord.json()["data"]) >= 1


@pytest.mark.asyncio
async def test_landlord_overview_and_users(client: AsyncClient):
    headers = await _super_admin_landlord_headers(client)

    # Overview telemetry
    res_overview = await client.get("/apis/v1/landlord/overview", headers=headers)
    assert res_overview.status_code == 200
    overview = res_overview.json()["data"]
    assert "stats" in overview
    assert overview["stats"]["tenants_count"] >= 1
    assert overview["stats"]["models_count"] >= 80
    assert "tenants_by_plan" in overview
    assert "recent_tenants" in overview

    # Users directory
    res_users = await client.get("/apis/v1/landlord/users", headers=headers)
    assert res_users.status_code == 200
    users_body = res_users.json()
    assert users_body["meta"]["total"] >= 2


@pytest.mark.asyncio
async def test_landlord_models_crud(client: AsyncClient):
    headers = await _super_admin_landlord_headers(client)

    # 1. Create custom model
    create_res = await client.post(
        "/apis/v1/landlord/models",
        headers=headers,
        json={
            "model_id": "custom-agentic-model-v1",
            "name": "Custom Agentic Model",
            "provider": "HarnessForge",
            "context_window": 128000,
            "tier": "flagship",
            "capabilities": ["agentic", "tools"],
            "is_active": True,
        },
    )
    assert create_res.status_code == 201
    model_data = create_res.json()["data"]
    model_uuid = model_data["id"]

    # 2. Get via regular active models endpoint
    get_res = await client.get(
        "/apis/v1/models/custom-agentic-model-v1",
        headers={"Host": "demo.harness-forge.test", "Authorization": headers["Authorization"]},
    )
    assert get_res.status_code == 200
    assert get_res.json()["data"]["name"] == "Custom Agentic Model"

    # 3. Update model
    update_res = await client.put(
        f"/apis/v1/landlord/models/{model_uuid}",
        headers=headers,
        json={"name": "Custom Agentic Model v2"},
    )
    assert update_res.status_code == 200
    assert update_res.json()["data"]["name"] == "Custom Agentic Model v2"

    # 4. Soft delete
    del_res = await client.delete(f"/apis/v1/landlord/models/{model_uuid}", headers=headers)
    assert del_res.status_code == 200

    # 5. Restore
    restore_res = await client.post(f"/apis/v1/landlord/models/{model_uuid}/restore", headers=headers)
    assert restore_res.status_code == 200

    # 6. Regular tenant cannot access landlord models
    regular_headers = await _regular_tenant_headers(client)
    forbidden_res = await client.get("/apis/v1/landlord/models", headers=regular_headers)
    assert forbidden_res.status_code == 403
