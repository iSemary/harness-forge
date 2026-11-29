import pytest
from httpx import AsyncClient

from app.core.protected_databases import (
    DatabaseSecurityError,
    assert_slug,
    assert_tenant_target_db,
    generate_tenant_db_name,
    is_protected_database,
)


@pytest.mark.asyncio
async def test_protected_databases_guard():
    # Valid tenant slugs
    assert assert_slug("demo") == "demo"
    assert assert_slug("acme-corp") == "acme-corp"
    assert generate_tenant_db_name("acme-corp") == "harnessforge_acme_corp"

    # Protected databases detection
    assert is_protected_database("postgres") is True
    assert is_protected_database("harnessforge_landlord") is True
    assert is_protected_database("harnessforge_utilities") is True
    assert is_protected_database("harnessforge_acme") is False

    # Target tenant assertions
    assert assert_tenant_target_db("harnessforge_acme") == "harnessforge_acme"

    with pytest.raises(DatabaseSecurityError):
        assert_tenant_target_db("harnessforge_landlord")

    with pytest.raises(DatabaseSecurityError):
        assert_tenant_target_db("postgres")

    with pytest.raises(DatabaseSecurityError):
        assert_tenant_target_db("custom_db")

    with pytest.raises(DatabaseSecurityError):
        assert_tenant_target_db("harnessforge_bad;DROP TABLE users;--")

    with pytest.raises(DatabaseSecurityError):
        assert_slug("bad slug with spaces")


@pytest.mark.asyncio
async def test_localization_bootstrap_and_endpoints(client: AsyncClient):
    # 1. Bootstrap
    resp = await client.get("/apis/v1/localization/bootstrap?lang=en")
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert "version" in data
    assert "languages" in data
    assert len(data["languages"]) >= 3
    assert "translations" in data
    assert data["translations"]["common.save"] == "Save"
    assert data["translations"]["nav.dashboard"] == "Dashboard"
    version = data["version"]

    # 2. Languages list
    langs_resp = await client.get("/apis/v1/languages")
    assert langs_resp.status_code == 200
    langs = langs_resp.json()["data"]
    lang_codes = [lang["code"] for lang in langs]
    assert "en" in lang_codes
    assert "ar" in lang_codes
    assert "fr" in lang_codes

    # 3. Arabic translations bundle
    ar_resp = await client.get("/apis/v1/translations?lang=ar")
    assert ar_resp.status_code == 200
    ar_data = ar_resp.json()["data"]
    assert ar_data["translations"]["common.save"] == "حفظ"
    assert ar_data["translations"]["nav.dashboard"] == "لوحة التحكم"

    # 4. French translations bundle
    fr_resp = await client.get("/apis/v1/translations?lang=fr")
    assert fr_resp.status_code == 200
    fr_data = fr_resp.json()["data"]
    assert fr_data["translations"]["common.save"] == "Enregistrer"

    # 5. Cache validation (ETag / version)
    cached_resp = await client.get(f"/apis/v1/translations?lang=en&version={version}")
    assert cached_resp.status_code == 304

    etag_resp = await client.get("/apis/v1/translations?lang=en", headers={"If-None-Match": f'"{version}"'})
    assert etag_resp.status_code == 304


@pytest.mark.asyncio
async def test_landlord_languages_crud_and_invalidation(client: AsyncClient):
    # Login as super admin
    login_resp = await client.post(
        "/apis/v1/auth/login",
        json={"email": "admin@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    auth_headers = {"Authorization": f"Bearer {token}", "Host": "landlord.harness-forge.test"}

    # Initial version
    b_resp = await client.get("/apis/v1/localization/bootstrap")
    v1 = b_resp.json()["data"]["version"]

    # Create new language
    create_resp = await client.post(
        "/apis/v1/landlord/languages",
        json={
            "code": "es",
            "name": "Spanish",
            "native_name": "Español",
            "is_rtl": False,
            "is_default": False,
            "is_active": True,
        },
        headers=auth_headers,
    )
    assert create_resp.status_code == 201

    # Check version invalidated
    b_resp2 = await client.get("/apis/v1/localization/bootstrap")
    v2 = b_resp2.json()["data"]["version"]
    assert v1 != v2

    # Verify new language in list
    langs_resp = await client.get("/apis/v1/languages")
    lang_codes = [lang["code"] for lang in langs_resp.json()["data"]]
    assert "es" in lang_codes


@pytest.mark.asyncio
async def test_landlord_translations_crud(client: AsyncClient):
    # Login as super admin
    login_resp = await client.post(
        "/apis/v1/auth/login",
        json={"email": "admin@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    token = login_resp.json()["data"]["access_token"]
    auth_headers = {"Authorization": f"Bearer {token}", "Host": "landlord.harness-forge.test"}

    # Add custom translation
    create_resp = await client.post(
        "/apis/v1/landlord/translations",
        json={
            "group": "custom",
            "key": "welcome_badge",
            "language_code": "en",
            "value": "Welcome to Forge",
        },
        headers=auth_headers,
    )
    assert create_resp.status_code == 201

    # Query bundle
    bundle_resp = await client.get("/apis/v1/translations?lang=en")
    assert bundle_resp.status_code == 200
    assert bundle_resp.json()["data"]["translations"]["custom.welcome_badge"] == "Welcome to Forge"


@pytest.mark.asyncio
async def test_tenant_db_health_endpoint(client: AsyncClient):
    # Login as super admin
    login_resp = await client.post(
        "/apis/v1/auth/login",
        json={"email": "admin@harness-forge.test", "password": "Password123!"},
        headers={"Host": "landlord.harness-forge.test"},
    )
    token = login_resp.json()["data"]["access_token"]
    auth_headers = {"Authorization": f"Bearer {token}", "Host": "landlord.harness-forge.test"}

    # Get tenants
    t_resp = await client.get("/apis/v1/tenants", headers=auth_headers)
    assert t_resp.status_code == 200
    tenants = t_resp.json()["data"]
    if isinstance(tenants, dict) and "items" in tenants:
        tenants = tenants["items"]
    demo_tenant = next(t for t in tenants if t["slug"] == "demo")

    health_resp = await client.get(f"/apis/v1/tenants/{demo_tenant['id']}/db-health", headers=auth_headers)
    assert health_resp.status_code == 200
    assert health_resp.json()["data"]["status"] == "healthy"
