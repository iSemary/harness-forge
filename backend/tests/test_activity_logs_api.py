import pytest
from httpx import AsyncClient


async def _admin_headers(client: AsyncClient) -> dict[str, str]:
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


async def _developer_headers(client: AsyncClient) -> dict[str, str]:
    import uuid

    from sqlalchemy import select

    from app.core.security import hash_password
    from app.modules.memberships.models import Membership, User
    from app.modules.tenants.models import Tenant
    from tests.conftest import TestingSessionLocal

    async with TestingSessionLocal() as session:
        stmt = select(User).where(User.email == "dev-audit@harness-forge.test")
        existing = (await session.execute(stmt)).scalar_one_or_none()
        if not existing:
            t = (await session.execute(select(Tenant).where(Tenant.slug == "demo"))).scalar_one()
            dev_user = User(
                id=uuid.uuid4(),
                email="dev-audit@harness-forge.test",
                full_name="Audit Developer",
                hashed_password=hash_password("Password123!"),
                is_active=True,
                is_super_admin=False,
            )
            session.add(dev_user)
            await session.flush()
            session.add(Membership(id=uuid.uuid4(), user_id=dev_user.id, tenant_id=t.id, role="developer"))
            await session.commit()

    res = await client.post(
        "/apis/v1/auth/login",
        json={"email": "dev-audit@harness-forge.test", "password": "Password123!"},
        headers={"Host": "demo.harness-forge.test"},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    return {
        "Host": "demo.harness-forge.test",
        "Authorization": f"Bearer {token}",
    }


async def _landlord_headers(client: AsyncClient) -> dict[str, str]:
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


@pytest.mark.asyncio
async def test_activity_logs_metadata_capture(client: AsyncClient):
    headers = await _admin_headers(client)
    headers["User-Agent"] = "HarnessForgeTestAgent/1.0"
    headers["X-Forwarded-For"] = "198.51.100.42"

    # Create a project to trigger activity log
    p_res = await client.post(
        "/apis/v1/projects",
        json={
            "name": "Audit Test Project",
            "slug": "audit-test-project",
            "environment": "development",
            "status": "active",
        },
        headers=headers,
    )
    assert p_res.status_code == 201
    p_id = p_res.json()["data"]["id"]

    # Query activity log for this project
    log_res = await client.get(
        f"/apis/v1/activity-logs?auditable_type=Project&auditable_id={p_id}",
        headers=headers,
    )
    assert log_res.status_code == 200
    logs = log_res.json()["data"]
    assert len(logs) >= 1
    target = next((log_item for log_item in logs if log_item["event"] == "created"), None)
    assert target is not None
    assert target["actor_email"] == "test@harness-forge.test"
    assert target["actor_name"] == "Tester"
    assert target["ip_address"] == "198.51.100.42"
    assert target["user_agent"] == "HarnessForgeTestAgent/1.0"
    assert "/apis/v1/projects" in target["url"]


@pytest.mark.asyncio
async def test_activity_logs_rbac_enforcement(client: AsyncClient):
    admin_headers = await _admin_headers(client)
    dev_headers = await _developer_headers(client)

    # 1. Admin can access global activity logs feed
    res_admin = await client.get("/apis/v1/activity-logs", headers=admin_headers)
    assert res_admin.status_code == 200
    assert "data" in res_admin.json()

    # 2. Developer is denied from global activity logs feed
    res_dev_global = await client.get("/apis/v1/activity-logs", headers=dev_headers)
    assert res_dev_global.status_code == 403

    # 3. Create project as admin
    p_res = await client.post(
        "/apis/v1/projects",
        json={"name": "Dev History Test", "slug": "dev-history-test", "environment": "development", "status": "active"},
        headers=admin_headers,
    )
    assert p_res.status_code == 201
    p_id = p_res.json()["data"]["id"]

    # 4. Developer CAN access record-level activity log for entity they have read permission for
    res_dev_scoped = await client.get(
        f"/apis/v1/activity-logs?auditable_type=Project&auditable_id={p_id}",
        headers=dev_headers,
    )
    assert res_dev_scoped.status_code == 200
    assert len(res_dev_scoped.json()["data"]) >= 1


@pytest.mark.asyncio
async def test_activity_logs_statistics_and_facets(client: AsyncClient):
    headers = await _admin_headers(client)

    # Trigger a project creation to populate events
    p_res = await client.post(
        "/apis/v1/projects",
        json={
            "name": "Facets Test Project",
            "slug": "facets-test-project",
            "environment": "development",
            "status": "active",
        },
        headers=headers,
    )
    assert p_res.status_code == 201

    # 1. Statistics
    stats_res = await client.get("/apis/v1/activity-logs/statistics", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()["data"]
    assert "total" in stats
    assert "today" in stats
    assert "created" in stats
    assert "updated" in stats
    assert "deleted" in stats

    # 2. Event types
    events_res = await client.get("/apis/v1/activity-logs/event-types", headers=headers)
    assert events_res.status_code == 200
    events = events_res.json()["data"]
    assert any(e["value"] == "created" for e in events)

    # 3. Auditable types
    types_res = await client.get("/apis/v1/activity-logs/auditable-types", headers=headers)
    assert types_res.status_code == 200
    types = types_res.json()["data"]
    assert any(t["value"] == "Project" for t in types)


@pytest.mark.asyncio
async def test_activity_logs_export_csv(client: AsyncClient):
    admin_headers = await _admin_headers(client)
    dev_headers = await _developer_headers(client)

    # Admin can export CSV
    res = await client.get("/apis/v1/activity-logs/export", headers=admin_headers)
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    assert "ID,Event,Entity Type,Entity ID" in res.text

    # Developer cannot export (lacks activity_logs:export)
    res_dev = await client.get("/apis/v1/activity-logs/export", headers=dev_headers)
    assert res_dev.status_code == 403


@pytest.mark.asyncio
async def test_landlord_activity_logs_endpoints(client: AsyncClient):
    headers = await _landlord_headers(client)

    # 1. Global list
    res = await client.get("/apis/v1/landlord/activity-logs", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "success"
    assert "meta" in body

    # 2. Statistics
    stats_res = await client.get("/apis/v1/landlord/activity-logs/statistics", headers=headers)
    assert stats_res.status_code == 200
    assert "total" in stats_res.json()["data"]

    # 3. Export
    export_res = await client.get("/apis/v1/landlord/activity-logs/export", headers=headers)
    assert export_res.status_code == 200
    assert "text/csv" in export_res.headers["content-type"]
