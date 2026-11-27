import pytest
from httpx import AsyncClient

from app.security.tenant_context import extract_subdomain_from_host


def test_subdomain_extraction_unit():
    assert extract_subdomain_from_host("demo.harness-forge.test") == "demo"
    assert extract_subdomain_from_host("demo.harness-forge.test:8000") == "demo"
    assert extract_subdomain_from_host("harness-forge.test") is None
    assert extract_subdomain_from_host("localhost") is None
    assert extract_subdomain_from_host("api.harness-forge.test") is None  # Reserved
    assert extract_subdomain_from_host("apis.harness-forge.test") is None  # Reserved
    assert extract_subdomain_from_host("invalid..harness-forge.test") is None


@pytest.mark.asyncio
async def test_tenant_current_endpoint_valid_subdomain(client: AsyncClient):
    response = await client.get(
        "/apis/v1/tenants/current",
        headers={"Host": "demo.harness-forge.test"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["slug"] == "demo"
    assert data["name"] == "Demo Organization"


@pytest.mark.asyncio
async def test_tenant_current_endpoint_missing_subdomain(client: AsyncClient):
    response = await client.get(
        "/apis/v1/tenants/current",
        headers={"Host": "harness-forge.test"},
    )
    assert response.status_code == 400
    assert "subdomain is required" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_tenant_current_endpoint_nonexistent_subdomain(client: AsyncClient):
    response = await client.get(
        "/apis/v1/tenants/current",
        headers={"Host": "unknown-org.harness-forge.test"},
    )
    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()
