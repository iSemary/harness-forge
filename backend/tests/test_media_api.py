import io
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.security import hash_password
from app.modules.memberships.models import Membership, User
from app.modules.tenants.models import Tenant
from tests.conftest import TestingSessionLocal

TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)

TINY_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00\xff\xd9"

SAMPLE_SVG_WITH_SCRIPT = (
    b'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onclick="alert(1)">'
    b'<rect width="100" height="100" fill="red"/>'
    b'<script>alert("xss")</script>'
    b'<a href="javascript:alert(2)"><text>Click</text></a>'
    b'</svg>'
)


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
async def test_single_media_upload_and_inspect(client: AsyncClient):
    headers = await _login_headers(client)

    files = {"file": ("test-logo.png", io.BytesIO(TINY_PNG), "image/png")}
    data = {"access_level": "public", "folder": "branding"}

    res = await client.post("/apis/v1/media/upload", headers=headers, files=files, data=data)
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "success"
    media_data = body["data"]
    assert media_data["original_name"] == "test-logo.png"
    assert media_data["extension"] == "png"
    assert media_data["mime_type"] == "image/png"
    assert media_data["size_bytes"] == len(TINY_PNG)
    assert media_data["access_level"] == "public"
    assert "storage_key" in media_data
    assert media_data["storage_key"].startswith("tenants/demo/branding/")
    assert media_data["url"].endswith(f"/apis/v1/media/{media_data['id']}/content")

    # Fetch metadata by ID
    meta_res = await client.get(f"/apis/v1/media/{media_data['id']}", headers=headers)
    assert meta_res.status_code == 200
    assert meta_res.json()["data"]["id"] == media_data["id"]

    # Fetch content (public, no auth required)
    content_res = await client.get(f"/apis/v1/media/{media_data['id']}/content")
    assert content_res.status_code == 200
    assert content_res.headers["content-type"] == "image/png"
    assert content_res.headers.get("x-content-type-options") == "nosniff"
    assert content_res.content == TINY_PNG


@pytest.mark.asyncio
async def test_media_bulk_upload(client: AsyncClient):
    headers = await _login_headers(client)

    files = [
        ("files", ("logo1.png", io.BytesIO(TINY_PNG), "image/png")),
        ("files", ("photo.jpg", io.BytesIO(TINY_JPEG), "image/jpeg")),
    ]
    res = await client.post("/apis/v1/media/upload/bulk", headers=headers, files=files)
    assert res.status_code == 201
    body = res.json()
    assert len(body["data"]) == 2
    assert body["data"][0]["extension"] == "png"
    assert body["data"][1]["extension"] == "jpg"


@pytest.mark.asyncio
async def test_media_validation_rejects_spoofed_content(client: AsyncClient):
    headers = await _login_headers(client)

    # Disguised HTML executable disguised as PNG
    fake_png = b"<html><script>malicious()</script></html>"
    files = {"file": ("malicious.png", io.BytesIO(fake_png), "image/png")}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
    assert res.status_code == 422
    assert "not supported" in res.json()["message"].lower() or "not allowed" in res.json()["message"].lower()


@pytest.mark.asyncio
async def test_media_validation_rejects_extension_mismatch(client: AsyncClient):
    headers = await _login_headers(client)

    # PNG bytes named .txt
    files = {"file": ("mismatched.txt", io.BytesIO(TINY_PNG), "text/plain")}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
    assert res.status_code == 422
    assert "does not match" in res.json()["message"].lower()


@pytest.mark.asyncio
async def test_svg_sanitization_and_security_headers(client: AsyncClient):
    headers = await _login_headers(client)

    files = {"file": ("graphic.svg", io.BytesIO(SAMPLE_SVG_WITH_SCRIPT), "image/svg+xml")}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # Fetch content
    content_res = await client.get(f"/apis/v1/media/{media_id}/content")
    assert content_res.status_code == 200
    assert "image/svg+xml" in content_res.headers["content-type"]
    assert "sandbox" in content_res.headers.get("content-security-policy", "")
    assert content_res.headers.get("x-content-type-options") == "nosniff"

    svg_text = content_res.content.decode("utf-8")
    # Verify script, event handler, and javascript: links were stripped
    assert "<script" not in svg_text
    assert "onclick" not in svg_text
    assert "javascript:" not in svg_text
    assert "<rect" in svg_text


@pytest.mark.asyncio
async def test_private_media_requires_authentication(client: AsyncClient):
    headers = await _login_headers(client)

    files = {"file": ("private-doc.png", io.BytesIO(TINY_PNG), "image/png")}
    data = {"access_level": "private"}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files, data=data)
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # Public request without token must fail with 401
    unauth_res = await client.get(f"/apis/v1/media/{media_id}/content")
    assert unauth_res.status_code == 401

    # Request with valid bearer token succeeds
    auth_res = await client.get(f"/apis/v1/media/{media_id}/content", headers=headers)
    assert auth_res.status_code == 200
    assert auth_res.content == TINY_PNG


@pytest.mark.asyncio
async def test_media_tenant_isolation(client: AsyncClient):
    headers = await _login_headers(client)

    files = {"file": ("secret.png", io.BytesIO(TINY_PNG), "image/png")}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # Create Tenant B and User B
    async with TestingSessionLocal() as session:
        tenant_b = Tenant(
            id=uuid.uuid4(),
            name="Tenant B",
            slug="tenant-b",
            plan="starter",
            is_active=True,
            settings={},
        )
        session.add(tenant_b)
        user_b = User(
            id=uuid.uuid4(),
            email="user_b@harness-forge.test",
            full_name="User B",
            hashed_password=hash_password("Password123!"),
            is_active=True,
        )
        session.add(user_b)
        await session.flush()
        session.add(Membership(user_id=user_b.id, tenant_id=tenant_b.id, role="admin"))
        await session.commit()

    headers_b = await _login_headers(
        client,
        email="user_b@harness-forge.test",
        password="Password123!",
        host="tenant-b.harness-forge.test",
    )

    # Tenant B attempts to fetch metadata of Tenant A's media -> 404
    meta_b = await client.get(f"/apis/v1/media/{media_id}", headers=headers_b)
    assert meta_b.status_code == 404

    # Tenant B attempts to delete Tenant A's media -> 404
    del_b = await client.delete(f"/apis/v1/media/{media_id}", headers=headers_b)
    assert del_b.status_code == 404


@pytest.mark.asyncio
async def test_media_rbac_matrix(client: AsyncClient):
    # Create users with developer, project_manager, reviewer roles
    async with TestingSessionLocal() as session:
        t = (await session.execute(select(Tenant).where(Tenant.slug == "demo"))).scalar_one()

        for role in ["developer", "project_manager", "reviewer"]:
            u = User(
                id=uuid.uuid4(),
                email=f"{role}@harness-forge.test",
                full_name=role.capitalize(),
                hashed_password=hash_password("Password123!"),
                is_active=True,
            )
            session.add(u)
            await session.flush()
            session.add(Membership(user_id=u.id, tenant_id=t.id, role=role))
        await session.commit()

    # Developer can upload
    dev_headers = await _login_headers(client, email="developer@harness-forge.test")
    files = {"file": ("dev.png", io.BytesIO(TINY_PNG), "image/png")}
    dev_res = await client.post("/apis/v1/media/upload", headers=dev_headers, files=files)
    assert dev_res.status_code == 201
    media_id = dev_res.json()["data"]["id"]

    # Developer cannot delete (requires MEDIA_DELETE which admin/super_admin have)
    dev_del = await client.delete(f"/apis/v1/media/{media_id}", headers=dev_headers)
    assert dev_del.status_code == 403

    # Reviewer cannot upload (requires MEDIA_UPLOAD)
    rev_headers = await _login_headers(client, email="reviewer@harness-forge.test")
    rev_files = {"file": ("rev.png", io.BytesIO(TINY_PNG), "image/png")}
    rev_res = await client.post("/apis/v1/media/upload", headers=rev_headers, files=rev_files)
    assert rev_res.status_code == 403


@pytest.mark.asyncio
async def test_media_delete_and_query(client: AsyncClient):
    headers = await _login_headers(client)

    files = {"file": ("to-delete.png", io.BytesIO(TINY_PNG), "image/png")}
    res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
    assert res.status_code == 201
    media_id = res.json()["data"]["id"]

    # Delete media
    del_res = await client.delete(f"/apis/v1/media/{media_id}", headers=headers)
    assert del_res.status_code == 200

    # Subsequent GET returns 404
    get_res = await client.get(f"/apis/v1/media/{media_id}", headers=headers)
    assert get_res.status_code == 404

    # Activity log recorded
    logs = await client.get(
        f"/apis/v1/activity-logs?auditable_type=MediaFile&auditable_id={media_id}",
        headers=headers,
    )
    assert logs.status_code == 200
    events = [log["event"] for log in logs.json()["data"]]
    assert "uploaded" in events
    assert "deleted" in events


@pytest.mark.asyncio
async def test_legacy_media_route_returns_404(client: AsyncClient):
    headers = await _login_headers(client)
    res = await client.post("/api/v1/media/upload", headers=headers)
    assert res.status_code == 404
