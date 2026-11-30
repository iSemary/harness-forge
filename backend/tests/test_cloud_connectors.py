import json
import uuid
from unittest.mock import AsyncMock, patch

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.modules.cloud_connectors.encryption import (
    DecryptionError,
    EncryptedCredentialsService,
    EncryptionConfigurationError,
)
from app.modules.cloud_connectors.gateway import (
    ConnectorRuntimeGateway,
)
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.oauth_state import (
    OAuthStatePayload,
    OAuthStateStore,
    generate_pkce_pair,
)
from app.modules.cloud_connectors.providers.base import (
    ConnectorAuthResult,
    ConnectorStatusResult,
)
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.memberships.models import Membership, User
from app.modules.roles.models import ModelHasRole, Role
from app.modules.tenants.models import Tenant
from tests.conftest import TestingSessionLocal


@pytest.fixture(autouse=True)
def configure_test_encryption_and_state():
    """Ensure in-memory state store and test encryption keys are set."""
    OAuthStateStore.set_in_memory_only(True)
    orig_key = settings.CONNECTOR_ENCRYPTION_KEY
    orig_prev = settings.CONNECTOR_ENCRYPTION_PREVIOUS_KEYS
    orig_gh_id = settings.CONNECTOR_GITHUB_CLIENT_ID
    orig_gh_sec = settings.CONNECTOR_GITHUB_CLIENT_SECRET

    if not settings.CONNECTOR_ENCRYPTION_KEY or len(settings.CONNECTOR_ENCRYPTION_KEY) != 64:
        settings.CONNECTOR_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    settings.CONNECTOR_GITHUB_CLIENT_ID = "mock_gh_client_id"
    settings.CONNECTOR_GITHUB_CLIENT_SECRET = "mock_gh_client_secret"

    yield

    settings.CONNECTOR_ENCRYPTION_KEY = orig_key
    settings.CONNECTOR_ENCRYPTION_PREVIOUS_KEYS = orig_prev
    settings.CONNECTOR_GITHUB_CLIENT_ID = orig_gh_id
    settings.CONNECTOR_GITHUB_CLIENT_SECRET = orig_gh_sec
    OAuthStateStore.set_in_memory_only(False)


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
    assert res.status_code == 200, f"Login failed: {res.text}"
    token = res.json()["data"]["access_token"]
    return {
        "Host": host,
        "Authorization": f"Bearer {token}",
    }


async def _create_tenant_user_with_role(email: str, role_name: str) -> None:
    async with TestingSessionLocal() as session:
        t_stmt = select(Tenant).where(Tenant.slug == "demo")
        tenant = (await session.execute(t_stmt)).scalar_one()

        u_id = uuid.uuid4()
        user = User(
            id=u_id,
            email=email,
            full_name=f"User {role_name}",
            hashed_password=hash_password("Password123!"),
            is_active=True,
            is_super_admin=False,
        )
        session.add(user)

        membership = Membership(
            id=uuid.uuid4(),
            user_id=u_id,
            tenant_id=tenant.id,
            role=role_name,
        )
        session.add(membership)

        r_stmt = select(Role).where(Role.name == role_name)
        role = (await session.execute(r_stmt)).scalar_one()
        session.add(ModelHasRole(role_id=role.id, model_type="User", model_id=u_id))

        await session.commit()


# ==============================================================================
# 1. Cryptographic Security & Key Management Tests
# ==============================================================================

def test_encryption_aes_256_gcm_roundtrip():
    tenant_id = uuid.uuid4()
    connection_id = uuid.uuid4()
    provider = "github"
    secret_payload = {"access_token": "gho_test1234567890", "refresh_token": "ghr_refresh"}

    # Encrypt
    envelope_json, kid = EncryptedCredentialsService.encrypt_credentials(
        data=secret_payload,
        tenant_id=tenant_id,
        provider=provider,
        connection_id=connection_id,
    )

    parsed = json.loads(envelope_json)
    assert "ciphertext" in parsed
    assert "nonce" in parsed
    assert "version" in parsed
    assert parsed["version"] == "1"
    assert parsed["kid"] == kid

    # Decrypt
    decrypted = EncryptedCredentialsService.decrypt_credentials(
        envelope_json=envelope_json,
        tenant_id=tenant_id,
        provider=provider,
        connection_id=connection_id,
    )

    assert decrypted == secret_payload


def test_encryption_random_nonce_and_aad_binding():
    tenant_id = uuid.uuid4()
    connection_id = uuid.uuid4()
    provider = "aws"
    secret_payload = {"aws_access_key_id": "AKIA123", "aws_secret_access_key": "SECRET456"}

    # Two encryptions produce different nonces and ciphertexts
    blob1_str, _ = EncryptedCredentialsService.encrypt_credentials(
        secret_payload, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    blob2_str, _ = EncryptedCredentialsService.encrypt_credentials(
        secret_payload, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    blob1 = json.loads(blob1_str)
    blob2 = json.loads(blob2_str)
    assert blob1["nonce"] != blob2["nonce"]
    assert blob1["ciphertext"] != blob2["ciphertext"]

    # Tampering with AAD: wrong tenant_id
    wrong_tenant = uuid.uuid4()
    with pytest.raises(DecryptionError):
        EncryptedCredentialsService.decrypt_credentials(
            blob1_str, tenant_id=wrong_tenant, provider=provider, connection_id=connection_id
        )

    # Tampering with AAD: wrong provider
    with pytest.raises(DecryptionError):
        EncryptedCredentialsService.decrypt_credentials(
            blob1_str, tenant_id=tenant_id, provider="gitlab", connection_id=connection_id
        )

    # Tampering with AAD: wrong connection_id
    wrong_conn = uuid.uuid4()
    with pytest.raises(DecryptionError):
        EncryptedCredentialsService.decrypt_credentials(
            blob1_str, tenant_id=tenant_id, provider=provider, connection_id=wrong_conn
        )


def test_encryption_key_rotation_and_fail_closed():
    old_key = "1" * 64
    new_key = "2" * 64
    tenant_id = uuid.uuid4()
    connection_id = uuid.uuid4()
    provider = "slack"
    secret_payload = {"bot_token": "xoxb-secret-token"}

    # 1. Encrypt with old key as primary
    settings.CONNECTOR_ENCRYPTION_KEY = f"old_kid:{old_key}"
    settings.CONNECTOR_ENCRYPTION_PREVIOUS_KEYS = ""
    old_envelope_json, old_kid = EncryptedCredentialsService.encrypt_credentials(
        secret_payload, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    assert old_kid == "old_kid"

    # 2. Configure new key as primary and old key as previous
    settings.CONNECTOR_ENCRYPTION_KEY = f"new_kid:{new_key}"
    settings.CONNECTOR_ENCRYPTION_PREVIOUS_KEYS = f"old_kid:{old_key}"

    # Decrypt should still succeed using old key in previous keys
    decrypted = EncryptedCredentialsService.decrypt_credentials(
        old_envelope_json, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    assert decrypted == secret_payload

    # Rotate credentials to new key
    new_envelope_json, new_kid = EncryptedCredentialsService.rotate_credentials(
        old_envelope_json, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    assert new_kid == "new_kid"

    # Verify new envelope decrypts cleanly with new key
    decrypted_new = EncryptedCredentialsService.decrypt_credentials(
        new_envelope_json, tenant_id=tenant_id, provider=provider, connection_id=connection_id
    )
    assert decrypted_new == secret_payload

    # 3. Fail closed on missing/invalid keys
    settings.CONNECTOR_ENCRYPTION_KEY = ""
    with pytest.raises(EncryptionConfigurationError):
        EncryptedCredentialsService._load_keys()

    with pytest.raises(EncryptionConfigurationError):
        EncryptedCredentialsService._parse_key_bytes("shortkey")


# ==============================================================================
# 2. OAuth State Store & PKCE Security Tests
# ==============================================================================

@pytest.mark.asyncio
async def test_oauth_state_pkce_and_single_use():
    verifier, challenge = generate_pkce_pair()
    assert len(verifier) >= 43
    assert len(challenge) >= 43
    assert verifier != challenge

    tenant_id = uuid.uuid4()
    user_id = uuid.uuid4()
    state = "test_oauth_state_12345"

    payload = OAuthStatePayload(
        state=state,
        provider="github",
        tenant_id=str(tenant_id),
        tenant_slug="demo",
        user_id=str(user_id),
        display_name="My GitHub Org",
        requested_scopes=["repo", "read:user"],
        code_verifier=verifier,
        return_url="http://localhost:3000/dashboard/cloud-connectors",
    )

    # Save state
    await OAuthStateStore.save_state(payload, ttl_seconds=300)

    # Consume state once -> success
    consumed = await OAuthStateStore.consume_state(state)
    assert consumed is not None
    assert consumed.provider == "github"
    assert consumed.tenant_id == str(tenant_id)
    assert consumed.code_verifier == verifier
    assert consumed.display_name == "My GitHub Org"

    # Consume state second time (replay prevention) -> None
    replayed = await OAuthStateStore.consume_state(state)
    assert replayed is None


# ==============================================================================
# 3. Provider Registry & Capabilities Tests
# ==============================================================================

def test_provider_registry_contains_all_initial_providers():
    expected = ["github", "gitlab", "bitbucket", "aws", "gcp", "azure", "slack", "discord"]
    for p in expected:
        assert CloudConnectorRegistry.is_registered(p)
        adapter = CloudConnectorRegistry.get_adapter(p)
        assert adapter is not None
        assert adapter.provider == p
        assert len(adapter.capabilities) > 0


# ==============================================================================
# 4. API Endpoints: Catalog & Connections
# ==============================================================================

@pytest.mark.asyncio
async def test_api_list_connectors_catalog(client: AsyncClient):
    headers = await _login_headers(client)

    # List catalog
    res = await client.get("/apis/v1/cloud-connectors", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "success"
    connectors = body["data"]
    assert len(connectors) >= 8

    providers = [c["provider"] for c in connectors]
    assert "github" in providers
    assert "aws" in providers
    assert "slack" in providers

    # Get single connector
    res_gh = await client.get("/apis/v1/cloud-connectors/github", headers=headers)
    assert res_gh.status_code == 200
    gh_data = res_gh.json()["data"]
    assert gh_data["provider"] == "github"
    assert gh_data["authentication_type"] == "oauth2"
    assert len(gh_data["capabilities"]) > 0


@pytest.mark.asyncio
async def test_api_oauth_connect_and_callback(client: AsyncClient):
    headers = await _login_headers(client)

    # Initiate OAuth for GitHub
    res = await client.post(
        "/apis/v1/cloud-connectors/github/connect",
        headers=headers,
        json={"display_name": "Team GitHub"},
    )
    assert res.status_code == 200, res.text
    data = res.json()["data"]
    assert "authorization_url" in data
    assert "state" in data
    assert "github.com/login/oauth/authorize" in data["authorization_url"]

    state = data["state"]

    # Mock exchange_code_for_tokens on GitHub adapter
    gh_adapter = CloudConnectorRegistry.get_adapter("github")
    mock_auth_result = ConnectorAuthResult(
        credentials={
            "access_token": "gho_mock_access_token_12345",
            "refresh_token": "ghr_mock_refresh_token_67890",
        },
        scopes=["repo", "read:user"],
        metadata={"login": "test-org", "account_id": "123456"},
    )

    with patch.object(gh_adapter, "handle_callback", new=AsyncMock(return_value=mock_auth_result)):
        # Callback with valid state
        cb_res = await client.get(
            f"/apis/v1/cloud-connectors/github/callback?code=mock_code&state={state}",
            follow_redirects=False,
        )
        assert cb_res.status_code == 302
        redirect_url = cb_res.headers["location"]
        assert "/dashboard/cloud-connectors" in redirect_url
        assert "provider=github" in redirect_url
        assert "connector_status=success" in redirect_url

        # Verify connection was saved in tenant DB
        conn_res = await client.get("/apis/v1/cloud-connectors/connections", headers=headers)
        assert conn_res.status_code == 200
        connections = conn_res.json()["data"]
        gh_conns = [c for c in connections if c["provider"] == "github"]
        assert len(gh_conns) == 1
        assert gh_conns[0]["display_name"] == "Team GitHub"
        assert gh_conns[0]["status"] == "connected"
        assert gh_conns[0]["scopes"] == ["repo", "read:user"]
        assert "account_id" in gh_conns[0]["metadata"]


@pytest.mark.asyncio
async def test_api_oauth_callback_invalid_state(client: AsyncClient):
    # Callback with an unknown or expired state
    res = await client.get(
        "/apis/v1/cloud-connectors/github/callback?code=bad_code&state=nonexistent_state",
        follow_redirects=False,
    )
    assert res.status_code == 302
    redirect_url = res.headers["location"]
    assert "error=invalid_or_expired_oauth_state" in redirect_url


@pytest.mark.asyncio
async def test_api_manual_credentials_lifecycle(client: AsyncClient):
    headers = await _login_headers(client)

    aws_adapter = CloudConnectorRegistry.get_adapter("aws")
    mock_auth_result = ConnectorAuthResult(
        credentials={"aws_access_key_id": "AKIAIOSFODNN7EXAMPLE", "aws_region": "us-east-1"},
        scopes=["sts:GetCallerIdentity", "s3:ListAllMyBuckets"],
        metadata={"account_id": "123456789012", "arn": "arn:aws:iam::123456789012:user/agent"},
    )

    status_mock = AsyncMock(return_value=ConnectorStatusResult(status="connected"))
    with patch.object(aws_adapter, "validate_credentials", new=AsyncMock(return_value=mock_auth_result)), \
         patch.object(aws_adapter, "get_connection_status", new=status_mock):

        # 1. Submit valid AWS credentials
        res = await client.post(
            "/apis/v1/cloud-connectors/aws/credentials",
            headers=headers,
            json={
                "display_name": "Production AWS Account",
                "credentials": {
                    "aws_access_key_id": "AKIAIOSFODNN7EXAMPLE",
                    "aws_secret_access_key": "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
                    "aws_region": "us-east-1",
                },
            },
        )
        assert res.status_code in (200, 201), f"Submit failed: {res.text}"
        conn_data = res.json()["data"]
        connection_id = conn_data["id"]
        assert conn_data["provider"] == "aws"
        assert conn_data["status"] == "connected"
        assert conn_data["display_name"] == "Production AWS Account"

        # Verify secrets are NOT in response
        assert "aws_secret_access_key" not in str(res.json())
        assert "wJalrXUtn" not in str(res.json())

        # 2. Check connection details endpoint
        detail_res = await client.get(f"/apis/v1/cloud-connectors/connections/{connection_id}", headers=headers)
        assert detail_res.status_code == 200
        detail = detail_res.json()["data"]
        assert detail["id"] == connection_id
        assert "aws_secret_access_key" not in str(detail)

        # 3. Check health status endpoint
        status_url = f"/apis/v1/cloud-connectors/connections/{connection_id}/check-status"
        status_res = await client.post(status_url, headers=headers)
        assert status_res.status_code == 200
        assert status_res.json()["data"]["status"] == "connected"

        # 4. Disconnect connection
        disc_url = f"/apis/v1/cloud-connectors/connections/{connection_id}/disconnect"
        disc_res = await client.post(disc_url, headers=headers)
        assert disc_res.status_code == 200
        assert disc_res.json()["data"]["status"] == "not_connected"

        # 5. Delete connection
        del_res = await client.delete(f"/apis/v1/cloud-connectors/connections/{connection_id}", headers=headers)
        assert del_res.status_code == 200

        # Verify it no longer appears in connections list
        list_res = await client.get("/apis/v1/cloud-connectors/connections", headers=headers)
        active_ids = [c["id"] for c in list_res.json()["data"]]
        assert connection_id not in active_ids


# ==============================================================================
# 5. Multi-Tenant Isolation Tests
# ==============================================================================

@pytest.mark.asyncio
async def test_multi_tenant_connection_isolation(client: AsyncClient):
    headers_demo = await _login_headers(client, host="demo.harness-forge.test")

    # Connect a service in Tenant Demo
    aws_adapter = CloudConnectorRegistry.get_adapter("aws")
    mock_auth = ConnectorAuthResult(
        credentials={"aws_access_key_id": "AKIA_TENANT_DEMO"},
        scopes=["s3:ListAllMyBuckets"],
        metadata={"account_id": "111111111111"},
    )
    with patch.object(aws_adapter, "validate_credentials", new=AsyncMock(return_value=mock_auth)):
        res = await client.post(
            "/apis/v1/cloud-connectors/aws/credentials",
            headers=headers_demo,
            json={
                "display_name": "Demo Tenant AWS",
                "credentials": {
                    "aws_access_key_id": "AKIA_TENANT_DEMO",
                    "aws_secret_access_key": "SECRET_KEY_DEMO",
                    "aws_region": "us-east-1",
                },
            },
        )
        assert res.status_code in (200, 201), f"submit_credentials failed with: {res.text}"
        demo_conn_id = res.json()["data"]["id"]

    # Provision a second tenant in DB
    async with TestingSessionLocal() as session:
        t2 = Tenant(
            id=uuid.uuid4(),
            name="Acme Corp",
            slug="acme",
            database="harnessforge_demo",  # reuse test engine
            plan="enterprise",
            is_active=True,
            settings={},
        )
        session.add(t2)
        u2 = User(
            id=uuid.uuid4(),
            email="acme_admin@harness-forge.test",
            full_name="Acme Admin",
            hashed_password=hash_password("Password123!"),
            is_active=True,
            is_super_admin=False,
        )
        session.add(u2)
        await session.flush()
        m2 = Membership(
            id=uuid.uuid4(),
            user_id=u2.id,
            tenant_id=t2.id,
            role="admin",
        )
        session.add(m2)
        await session.commit()

    headers_acme = await _login_headers(
        client,
        email="acme_admin@harness-forge.test",
        password="Password123!",
        host="acme.harness-forge.test",
    )

    # Acme attempts to view connections -> should be empty
    acme_list = await client.get("/apis/v1/cloud-connectors/connections", headers=headers_acme)
    assert acme_list.status_code == 200
    acme_ids = [c["id"] for c in acme_list.json()["data"]]
    assert demo_conn_id not in acme_ids

    # Acme attempts to access Demo's connection by ID -> 404
    acme_get = await client.get(f"/apis/v1/cloud-connectors/connections/{demo_conn_id}", headers=headers_acme)
    assert acme_get.status_code == 404

    # Acme attempts to delete Demo's connection -> 404
    acme_del = await client.delete(f"/apis/v1/cloud-connectors/connections/{demo_conn_id}", headers=headers_acme)
    assert acme_del.status_code == 404


# ==============================================================================
# 6. RBAC Granular Authorization Tests
# ==============================================================================

@pytest.mark.asyncio
async def test_rbac_permission_enforcement(client: AsyncClient):
    admin_headers = await _login_headers(client)

    # 1. Create reviewer user (connectors:read only)
    reviewer_email = f"reviewer_{uuid.uuid4().hex[:6]}@example.com"
    await _create_tenant_user_with_role(reviewer_email, "reviewer")

    # 2. Create developer user (connectors:read, connectors:manage, NO connectors:delete)
    dev_email = f"dev_{uuid.uuid4().hex[:6]}@example.com"
    await _create_tenant_user_with_role(dev_email, "developer")

    # Login as reviewer
    rev_headers = await _login_headers(client, email=reviewer_email)

    # Reviewer CAN read catalog and connections
    can_read_cat = await client.get("/apis/v1/cloud-connectors", headers=rev_headers)
    assert can_read_cat.status_code == 200
    can_read_conn = await client.get("/apis/v1/cloud-connectors/connections", headers=rev_headers)
    assert can_read_conn.status_code == 200

    # Reviewer CANNOT create credentials (needs connectors:manage) -> 403
    cant_create = await client.post(
        "/apis/v1/cloud-connectors/aws/credentials",
        headers=rev_headers,
        json={"display_name": "Unauthorized", "credentials": {}},
    )
    assert cant_create.status_code == 403

    # Login as developer
    dev_auth_headers = await _login_headers(client, email=dev_email)

    # Developer CAN connect
    aws_adapter = CloudConnectorRegistry.get_adapter("aws")
    mock_auth = ConnectorAuthResult(
        credentials={"aws_access_key_id": "AKIA_DEV"},
        scopes=["s3:ListAllMyBuckets"],
        metadata={},
    )
    with patch.object(aws_adapter, "validate_credentials", new=AsyncMock(return_value=mock_auth)):
        dev_connect_res = await client.post(
            "/apis/v1/cloud-connectors/aws/credentials",
            headers=dev_auth_headers,
            json={
                "display_name": "Developer AWS",
                "credentials": {
                    "aws_access_key_id": "AKIA_DEV",
                    "aws_secret_access_key": "DEV_SECRET",
                    "aws_region": "us-west-2",
                },
            },
        )
        assert dev_connect_res.status_code in (200, 201), f"dev_connect_res failed: {dev_connect_res.text}"
        dev_conn_id = dev_connect_res.json()["data"]["id"]

        # Developer CANNOT delete connection (needs connectors:delete) -> 403
        del_dev_url = f"/apis/v1/cloud-connectors/connections/{dev_conn_id}"
        cant_delete = await client.delete(del_dev_url, headers=dev_auth_headers)
        assert cant_delete.status_code == 403

        # Admin CAN delete connection
        admin_del = await client.delete(f"/apis/v1/cloud-connectors/connections/{dev_conn_id}", headers=admin_headers)
        assert admin_del.status_code == 200


# ==============================================================================
# 7. Connector Runtime Gateway (Agent Tool Execution Context) Tests
# ==============================================================================

@pytest.mark.asyncio
async def test_connector_runtime_gateway_authorization():
    tenant_id = uuid.uuid4()
    connection_id = uuid.uuid4()
    secret_payload = {"access_token": "gho_valid_runtime_token_123"}

    # Encrypt credentials
    encrypted_blob_str, kid = EncryptedCredentialsService.encrypt_credentials(
        secret_payload, tenant_id=tenant_id, provider="github", connection_id=connection_id
    )

    mock_connection = WorkspaceConnection(
        id=connection_id,
        tenant_id=tenant_id,
        connector_id=uuid.uuid4(),
        provider="github",
        display_name="Runtime GitHub",
        status="connected",
        encrypted_credentials=encrypted_blob_str,
        key_version=kid,
        scopes=["read:user", "repo"],
        metadata={},
    )

    async with TestingSessionLocal() as session:
        session.add(mock_connection)
        await session.commit()

        # 1. Resolve context with capability having authorized scopes
        ctx = await ConnectorRuntimeGateway.resolve_authorized_context(
            db=session,
            tenant_id=tenant_id,
            connection_id=connection_id,
            capability_name="github.list_repos",
        )
        assert ctx.provider == "github"
        assert ctx.credentials.get("access_token") == "gho_valid_runtime_token_123"
        assert "repo" in ctx.scopes

        # 2. Modify connection to have missing scopes
        mock_connection.scopes = ["read:user"]
        await session.commit()

        # Now github.list_repos (which requires repo) should raise PermissionError
        with pytest.raises(PermissionError):
            await ConnectorRuntimeGateway.resolve_authorized_context(
                db=session,
                tenant_id=tenant_id,
                connection_id=connection_id,
                capability_name="github.list_repos",
            )
