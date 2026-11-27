import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_root_health(client: AsyncClient):
    response = await client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "harnessforge-backend"


@pytest.mark.asyncio
async def test_v1_health_root_domain(client: AsyncClient):
    response = await client.get(
        "/api/v1/health",
        headers={"Host": "harness-forge.test"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["tenant"] is None


@pytest.mark.asyncio
async def test_v1_health_tenant_subdomain(client: AsyncClient):
    response = await client.get(
        "/api/v1/health",
        headers={"Host": "demo.harness-forge.test"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["tenant"] is not None
    assert data["tenant"]["slug"] == "demo"
    assert response.headers.get("x-tenant-slug") == "demo"
