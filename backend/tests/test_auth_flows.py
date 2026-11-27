import re

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import settings
from app.main import app

MAILPIT_API = "http://127.0.0.1:8025/api/v1"


@pytest.mark.asyncio
async def test_register_new_user_and_workspace():
    # Clear mailpit before test
    try:
        async with httpx.AsyncClient() as client:
            await client.delete(f"{MAILPIT_API}/messages")
    except Exception:
        pass

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://harness-forge.test:8085",
    ) as ac:
        # Invalid tenant name with symbols/dashes must be rejected (English letters and numbers only)
        invalid_res = await ac.post(
            "/apis/v1/auth/register",
            json={
                "full_name": "Alice Innovator",
                "email": "alice@innovate.test",
                "password": "Password123!",
                "workspace_name": "Innovate-Labs!",
                "workspace_slug": "innovate-labs",
            },
        )
        assert invalid_res.status_code == 422
        assert "letters and numbers" in str(invalid_res.json())

        # Register new workspace + user with alphanumeric tenant name
        reg_payload = {
            "full_name": "Alice Innovator",
            "email": "alice@innovate.test",
            "password": "Password123!",
            "workspace_name": "InnovateLabs",
            "workspace_slug": "innovatelabs",
        }
        res = await ac.post("/apis/v1/auth/register", json=reg_payload)
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["status"] == "success"
        assert "access_token" in data["data"]
        assert data["data"]["user"]["email"] == "alice@innovate.test"
        assert data["data"]["user"]["workspace_slug"] == "innovatelabs"

        # Check cookies
        assert "access_token" in res.cookies

        # Duplicate email should fail
        dup_email_res = await ac.post(
            "/apis/v1/auth/register",
            json={**reg_payload, "workspace_slug": "differentslug"},
        )
        assert dup_email_res.status_code == 400
        assert "already exists" in (dup_email_res.json().get("message") or dup_email_res.json().get("detail", ""))

        # Duplicate slug should fail
        dup_slug_res = await ac.post(
            "/apis/v1/auth/register",
            json={**reg_payload, "email": "different@innovate.test"},
        )
        assert dup_slug_res.status_code == 400
        assert "already taken" in (dup_slug_res.json().get("message") or dup_slug_res.json().get("detail", ""))


@pytest.mark.asyncio
async def test_forgot_and_reset_password_flow():
    # Clear mailpit
    try:
        async with httpx.AsyncClient() as client:
            await client.delete(f"{MAILPIT_API}/messages")
    except Exception:
        pass

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://harness-forge.test:8085",
    ) as ac:
        # Register user with alphanumeric workspace
        reg_payload = {
            "full_name": "Bob Builder",
            "email": "bob@builder.test",
            "password": "OriginalPassword123!",
            "workspace_name": "BobConstruction",
            "workspace_slug": "bobconstruction",
        }
        reg_res = await ac.post("/apis/v1/auth/register", json=reg_payload)
        assert reg_res.status_code == 200

        # Non-alphanumeric tenant_name must fail validation (422)
        invalid_forgot = await ac.post(
            "/apis/v1/auth/forgot-password",
            json={"email": "bob@builder.test", "tenant_name": "bob-construction!"},
        )
        assert invalid_forgot.status_code == 422
        assert "letters and numbers" in str(invalid_forgot.json())

        # Request forgot password with valid tenant_name
        forgot_res = await ac.post(
            "/apis/v1/auth/forgot-password",
            json={"email": "bob@builder.test", "tenant_name": "bobconstruction"},
        )
        assert forgot_res.status_code == 200
        assert forgot_res.json()["status"] == "success"

        # Check Mailpit for reset link
        async with httpx.AsyncClient() as client:
            mp_res = await client.get(f"{MAILPIT_API}/messages")
            assert mp_res.status_code == 200
            messages = mp_res.json()["messages"]
            reset_msg = next((m for m in messages if "Reset your HarnessForge password" in m["Subject"]), None)
            assert reset_msg is not None, "Password reset email was not found in Mailpit"

            # Fetch message HTML body
            msg_detail = await client.get(f"{MAILPIT_API}/message/{reset_msg['ID']}")
            body = msg_detail.json().get("HTML", "") + msg_detail.json().get("Text", "")

        # Extract token from URL
        match = re.search(r"token=([A-Za-z0-9_-]+)", body)
        assert match is not None, f"Could not find token in email body: {body}"
        token = match.group(1)

        # Validate token
        val_res = await ac.post(
            "/apis/v1/auth/validate-reset-token",
            json={"token": token},
        )
        assert val_res.status_code == 200
        assert val_res.json()["data"]["valid"] is True
        assert val_res.json()["data"]["email"] == "bob@builder.test"

        # Passwords mismatch should fail
        mismatch_res = await ac.post(
            "/apis/v1/auth/reset-password",
            json={
                "token": token,
                "password": "NewSecretPassword123!",
                "password_confirmation": "WrongConfirmation123!",
            },
        )
        assert mismatch_res.status_code == 422

        # Reset password successfully
        reset_res = await ac.post(
            "/apis/v1/auth/reset-password",
            json={
                "token": token,
                "password": "NewSecretPassword123!",
                "password_confirmation": "NewSecretPassword123!",
            },
        )
        assert reset_res.status_code == 200
        assert reset_res.json()["status"] == "success"

        # Token should now be invalid (used)
        val_used_res = await ac.post(
            "/apis/v1/auth/validate-reset-token",
            json={"token": token},
        )
        assert val_used_res.status_code == 200
        assert val_used_res.json()["data"]["valid"] is False

        # Login with old password fails
        old_login = await ac.post(
            "/apis/v1/auth/login",
            json={"email": "bob@builder.test", "password": "OriginalPassword123!", "tenant_name": "bobconstruction"},
        )
        assert old_login.status_code == 401

        # Login on root domain without tenant_name fails with 400
        missing_tenant_login = await ac.post(
            "/apis/v1/auth/login",
            json={"email": "bob@builder.test", "password": "NewSecretPassword123!"},
        )
        assert missing_tenant_login.status_code == 400
        assert "Tenant name is required" in missing_tenant_login.json()["message"]

        # Login with non-alphanumeric tenant_name fails with 422
        invalid_tenant_login = await ac.post(
            "/apis/v1/auth/login",
            json={
                "email": "bob@builder.test",
                "password": "NewSecretPassword123!",
                "tenant_name": "bob-construction!",
            },
        )
        assert invalid_tenant_login.status_code == 422
        assert "letters and numbers" in str(invalid_tenant_login.json())

        # Login with valid tenant_name succeeds
        new_login = await ac.post(
            "/apis/v1/auth/login",
            json={
                "email": "bob@builder.test",
                "password": "NewSecretPassword123!",
                "tenant_name": "bobconstruction",
            },
        )
        assert new_login.status_code == 200
        assert new_login.json()["status"] == "success"
        assert new_login.json()["data"]["tenant"]["slug"] == "bobconstruction"


@pytest.mark.asyncio
async def test_oauth_providers_and_authorization(setup_db: None, monkeypatch: pytest.MonkeyPatch):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://harness-forge.test") as ac:
        # 1. Get providers
        res = await ac.get("/apis/v1/auth/oauth/providers")
        assert res.status_code == 200
        data = res.json()["data"]
        assert "google" in data
        assert "github" in data

        # 2. Unsupported provider
        unsupported = await ac.get("/apis/v1/auth/oauth/facebook/authorize")
        assert unsupported.status_code == 400
        assert "Unsupported OAuth provider" in unsupported.json()["message"]

        # 3. Unconfigured Google OAuth returns 400
        monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "")
        monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "")
        unconfigured = await ac.get("/apis/v1/auth/oauth/google/authorize")
        assert unconfigured.status_code == 400
        assert "Google OAuth is not configured" in unconfigured.json()["message"]

        # 4. Configured Google OAuth returns 200 with URL
        monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "mock-google-client-id")
        monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "mock-google-secret")
        configured = await ac.get("/apis/v1/auth/oauth/google/authorize?tenant_name=demo")
        assert configured.status_code == 200
        auth_data = configured.json()["data"]
        assert "accounts.google.com" in auth_data["authorization_url"]
        assert "mock-google-client-id" in auth_data["authorization_url"]

        # 5. Configured GitHub OAuth returns 200 with URL
        monkeypatch.setattr(settings, "GITHUB_CLIENT_ID", "mock-github-client-id")
        monkeypatch.setattr(settings, "GITHUB_CLIENT_SECRET", "mock-github-secret")
        gh_configured = await ac.get("/apis/v1/auth/oauth/github/authorize?tenant_name=demo")
        assert gh_configured.status_code == 200
        gh_data = gh_configured.json()["data"]
        assert "github.com/login/oauth/authorize" in gh_data["authorization_url"]
        assert "mock-github-client-id" in gh_data["authorization_url"]
