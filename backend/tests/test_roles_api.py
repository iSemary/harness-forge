import uuid

import pytest
from httpx import AsyncClient


async def _login_headers(
    client: AsyncClient,
    email: str = "test@harness-forge.test",
    password: str = "Password123!",
    host: str = "demo.harness-forge.test",
) -> dict[str, str]:
    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": email, "password": password},
        headers={"Host": host},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    return {
        "Host": host,
        "Authorization": f"Bearer {token}",
    }


@pytest.mark.asyncio
async def test_list_roles_and_permissions(client: AsyncClient):
    headers = await _login_headers(client)

    # 1. List roles
    res = await client.get("/apis/v1/roles", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    roles = data["data"]
    assert len(roles) >= 4
    role_names = [r["name"] for r in roles]
    assert "admin" in role_names
    assert "developer" in role_names
    assert "project_manager" in role_names
    assert "reviewer" in role_names

    # Check protected status on admin
    admin_role = next(r for r in roles if r["name"] == "admin")
    assert admin_role["is_protected"] is True

    # 2. List permissions
    perm_res = await client.get("/apis/v1/permissions", headers=headers)
    assert perm_res.status_code == 200
    perms = perm_res.json()["data"]
    assert len(perms) > 0
    perm_names = [p["name"] for p in perms]
    assert "knowledge_base:read" in perm_names
    assert "roles:read" in perm_names

    # 3. List grouped permissions
    grp_res = await client.get("/apis/v1/permissions/grouped", headers=headers)
    assert grp_res.status_code == 200
    grouped = grp_res.json()["data"]
    assert "Knowledge Base" in grouped
    assert "Roles & Permissions" in grouped


@pytest.mark.asyncio
async def test_role_crud_and_protection(client: AsyncClient):
    headers = await _login_headers(client)

    # 1. Fetch available permissions
    perm_res = await client.get("/apis/v1/permissions", headers=headers)
    perms = perm_res.json()["data"]
    sample_pids = [p["id"] for p in perms[:3]]

    # 2. Create custom role
    role_name = f"custom_role_{uuid.uuid4().hex[:6]}"
    create_res = await client.post(
        "/apis/v1/roles",
        headers=headers,
        json={
            "name": role_name,
            "description": "Test custom role",
            "permissions": sample_pids,
        },
    )
    assert create_res.status_code == 201
    created_role = create_res.json()["data"]
    assert created_role["name"] == role_name
    assert created_role["is_protected"] is False
    assert len(created_role["permissions"]) == 3
    role_id = created_role["id"]

    # 3. Update role
    update_res = await client.put(
        f"/apis/v1/roles/{role_id}",
        headers=headers,
        json={
            "description": "Updated custom role description",
            "permissions": sample_pids[:1],
        },
    )
    assert update_res.status_code == 200
    updated_role = update_res.json()["data"]
    assert updated_role["description"] == "Updated custom role description"
    assert len(updated_role["permissions"]) == 1

    # 4. Attempt to delete protected role 'admin' -> should fail
    roles_res = await client.get("/apis/v1/roles", headers=headers)
    admin_role = next(r for r in roles_res.json()["data"] if r["name"] == "admin")
    del_admin_res = await client.delete(f"/apis/v1/roles/{admin_role['id']}", headers=headers)
    assert del_admin_res.status_code in (400, 403)

    # 5. Delete custom role -> should succeed
    del_res = await client.delete(f"/apis/v1/roles/{role_id}", headers=headers)
    assert del_res.status_code == 200


@pytest.mark.asyncio
async def test_tenant_user_management(client: AsyncClient):
    headers = await _login_headers(client)

    # 1. List roles to get developer role ID
    roles_res = await client.get("/apis/v1/roles", headers=headers)
    dev_role = next(r for r in roles_res.json()["data"] if r["name"] == "developer")

    # 2. Create a new tenant user
    test_email = f"user_{uuid.uuid4().hex[:8]}@example.com"
    create_user_res = await client.post(
        "/apis/v1/users",
        headers=headers,
        json={
            "email": test_email,
            "full_name": "Test User",
            "password": "Password123!",
            "role_ids": [dev_role["id"]],
        },
    )
    assert create_user_res.status_code == 201
    user_data = create_user_res.json()["data"]
    assert user_data["email"] == test_email
    assert len(user_data["roles"]) == 1
    assert user_data["roles"][0]["name"] == "developer"
    user_id = user_data["id"]

    # 3. Update user
    update_user_res = await client.put(
        f"/apis/v1/users/{user_id}",
        headers=headers,
        json={
            "full_name": "Updated Test User",
            "is_active": True,
        },
    )
    assert update_user_res.status_code == 200
    assert update_user_res.json()["data"]["full_name"] == "Updated Test User"

    # 4. Delete user
    del_user_res = await client.delete(f"/apis/v1/users/{user_id}", headers=headers)
    assert del_user_res.status_code == 200
