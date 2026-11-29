import asyncio
import subprocess

import httpx

LANDLORD_HOST = "http://harness-forge.test"
DEMO_HOST = "http://demo.harness-forge.test"
EMAIL = "admin@harness-forge.test"
PASSWORD = "Password123!"

def unwrap(res: httpx.Response):
    body = res.json()
    if isinstance(body, dict) and "data" in body and body.get("status") == "success":
        return body["data"]
    return body

async def run_landlord_tests():
    print("\n" + "=" * 60)
    print("RUNNING LANDLORD PORTAL TESTS (http://harness-forge.test)")
    print("=" * 60)

    async with httpx.AsyncClient(base_url=LANDLORD_HOST, timeout=30.0) as client:
        # 1. Login
        login_res = await client.post("/apis/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
        assert login_res.status_code == 200, f"Landlord login failed: {login_res.status_code} {login_res.text}"
        data = unwrap(login_res)
        token = data.get("access_token")
        headers = {"Authorization": f"Bearer {token}"}
        print("✓ 1. Landlord login successful. Token acquired.")

        # 2. Check /auth/me
        me_res = await client.get("/apis/v1/auth/me", headers=headers)
        assert me_res.status_code == 200, f"/auth/me failed: {me_res.text}"
        me_data = unwrap(me_res)
        assert me_data.get("is_super_admin") is True, f"Expected super_admin=True on landlord, got {me_data}"
        print(
            f"✓ 2. Verified Landlord identity: {me_data.get('email')}, "
            f"is_super_admin={me_data.get('is_super_admin')}"
        )

        # 3. Check /tenants - should only have demo now
        tenants_res = await client.get("/apis/v1/tenants", headers=headers)
        assert tenants_res.status_code == 200, f"/tenants failed: {tenants_res.text}"
        tenants_data = unwrap(tenants_res)
        items = tenants_data.get("items", []) if isinstance(tenants_data, dict) else tenants_data
        slugs = [t["slug"] for t in items]
        print(f"✓ 3. Verified Landlord tenants list: {slugs}")
        assert "demo" in slugs, "Expected 'demo' tenant in landlord"
        assert "acmetest" not in slugs and "betatest" not in slugs, f"Unexpected leftover tenants: {slugs}"

        # 4. Check /models
        models_res = await client.get("/apis/v1/models", headers=headers)
        assert models_res.status_code == 200, f"/models failed: {models_res.text}"
        models_data = unwrap(models_res)
        models = models_data.get("items", []) if isinstance(models_data, dict) else models_data
        print(f"✓ 4. Verified Landlord models count: {len(models)}")

        # 5. Check /languages
        lang_res = await client.get("/apis/v1/languages", headers=headers)
        assert lang_res.status_code == 200, f"/languages failed: {lang_res.text}"
        langs_data = unwrap(lang_res)
        langs = langs_data.get("items", []) if isinstance(langs_data, dict) else langs_data
        print(f"✓ 5. Verified Landlord languages count: {len(langs)}")

        # 6. Check SSR dashboard pages
        cookies = {"access_token": token}
        landlord_pages = [
            "/dashboard",
            "/dashboard/tenants",
            "/dashboard/models",
            "/dashboard/users",
            "/dashboard/activity-logs",
        ]
        for path in landlord_pages:
            page_res = await client.get(path, headers=headers, cookies=cookies)
            assert page_res.status_code == 200, f"SSR page {path} returned {page_res.status_code}"
            print(f"✓ 6. Verified Landlord SSR page '{path}' -> HTTP 200")


async def run_demo_tests():
    print("\n" + "=" * 60)
    print("RUNNING DEMO TENANT TESTS (http://demo.harness-forge.test)")
    print("=" * 60)

    async with httpx.AsyncClient(base_url=DEMO_HOST, timeout=30.0) as client:
        # 1. Login
        login_res = await client.post("/apis/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
        assert login_res.status_code == 200, f"Demo login failed: {login_res.status_code} {login_res.text}"
        login_data = unwrap(login_res)
        token = login_data.get("access_token")
        headers = {"Authorization": f"Bearer {token}"}
        cookies = {"access_token": token, "hf_tenant_slug": "demo"}
        print("✓ 1. Demo tenant login successful. Token acquired.")

        # 2. Check /auth/me
        me_res = await client.get("/apis/v1/auth/me", headers=headers)
        assert me_res.status_code == 200, f"/auth/me failed: {me_res.text}"
        me_data = unwrap(me_res)
        print(
            f"✓ 2. Demo tenant identity: {me_data.get('email')}, "
            f"role={me_data.get('role')}, permissions={len(me_data.get('permissions', []))}"
        )

        # 3. Check /roles and /permissions
        roles_res = await client.get("/apis/v1/roles", headers=headers)
        assert roles_res.status_code == 200, f"/roles failed: {roles_res.text}"
        roles_data = unwrap(roles_res)
        roles = roles_data.get("items", []) if isinstance(roles_data, dict) else roles_data
        role_names = [r["name"] for r in roles]
        print(f"✓ 3. Verified Tenant Roles: {role_names}")
        for expected in ["admin", "developer", "project_manager", "reviewer"]:
            assert expected in role_names, f"Expected default role {expected} not found"

        grouped_res = await client.get("/apis/v1/permissions/grouped", headers=headers)
        assert grouped_res.status_code == 200, f"/permissions/grouped failed: {grouped_res.text}"
        grouped = unwrap(grouped_res)
        print(f"✓ 4. Verified Grouped Permissions modules: {list(grouped.keys())}")
        assert len(grouped.keys()) >= 8, f"Expected at least 8 modules, got {list(grouped.keys())}"

        # 4. Create custom role with permissions
        all_perms = []
        for groups in grouped.values():
            for plist in groups.values():
                all_perms.extend(plist)
        selected_perm_ids = [p["id"] for p in all_perms[:3]]

        create_role_res = await client.post(
            "/apis/v1/roles",
            headers=headers,
            json={
                "name": "QA Specialist",
                "description": "Custom role for QA testing",
                "permissions": selected_perm_ids
            }
        )
        assert create_role_res.status_code == 201, f"Failed to create custom role: {create_role_res.text}"
        created_role = unwrap(create_role_res)
        role_id = created_role["id"]
        print(f"✓ 5. Successfully created custom role '{created_role['name']}' with ID {role_id}")

        # 5. Guard against deleting protected role
        admin_role = next(r for r in roles if r["name"] == "admin")
        del_admin_res = await client.delete(f"/apis/v1/roles/{admin_role['id']}", headers=headers)
        assert del_admin_res.status_code in (400, 409), (
            f"Expected 400 or 409 when deleting protected role, got {del_admin_res.status_code}"
        )
        print("✓ 6. Verified protected role 'admin' cannot be deleted (HTTP guard active).")

        # Clean up custom role
        del_custom_res = await client.delete(f"/apis/v1/roles/{role_id}", headers=headers)
        assert del_custom_res.status_code in (200, 204), f"Failed to delete custom role: {del_custom_res.status_code}"
        print("✓ 7. Successfully deleted custom role.")

        # 6. Check /users
        users_res = await client.get("/apis/v1/users", headers=headers)
        assert users_res.status_code == 200, f"/users failed: {users_res.text}"
        users_data = unwrap(users_res)
        users = users_data.get("items", []) if isinstance(users_data, dict) else users_data
        emails = [u["email"] for u in users]
        print(f"✓ 8. Verified Tenant Users: {emails}")
        assert EMAIL in emails, "Expected admin user in tenant users list"

        # 7. Test Media Isolation: Upload a file to demo tenant
        # 1x1 transparent PNG
        png_bytes = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00"
            b"\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        files = {"file": ("demo_test_image.png", png_bytes, "image/png")}
        upload_res = await client.post("/apis/v1/media/upload", headers=headers, files=files)
        assert upload_res.status_code == 201, f"Media upload failed: {upload_res.status_code} {upload_res.text}"
        media_data = unwrap(upload_res)
        media_id = media_data["id"]
        print(f"✓ 9. Uploaded test media file on demo tenant: id={media_id}, filename={media_data['original_name']}")

        # Verify DB directly: media_files in harnessforge_demo vs harnessforge_landlord
        demo_sql = f"SELECT count(*) FROM media_files WHERE id = '{media_id}';"
        demo_cmd = [
            "docker", "compose", "exec", "-T", "postgres",
            "psql", "-U", "harnessforge", "-d", "harnessforge_demo", "-t", "-c", demo_sql,
        ]
        demo_db_check = subprocess.run(demo_cmd, capture_output=True, text=True)
        assert "1" in demo_db_check.stdout, f"Expected media file in harnessforge_demo, got: {demo_db_check.stdout}"

        landlord_cmd = [
            "docker", "compose", "exec", "-T", "postgres",
            "psql", "-U", "harnessforge", "-d", "harnessforge_landlord", "-t", "-c", demo_sql,
        ]
        landlord_db_check = subprocess.run(landlord_cmd, capture_output=True, text=True)
        assert "0" in landlord_db_check.stdout, (
            f"Expected media file NOT in harnessforge_landlord, got: {landlord_db_check.stdout}"
        )
        print(
            "✓ 10. Verified strict DB isolation: Record exists in "
            "'harnessforge_demo.media_files' and 0 in 'harnessforge_landlord.media_files'!"
        )

        # Clean up media file
        del_media_res = await client.delete(f"/apis/v1/media/{media_id}", headers=headers)
        assert del_media_res.status_code in (200, 204), f"Delete media failed: {del_media_res.status_code}"
        print("✓ 11. Successfully deleted test media file.")

        # 8. Check Knowledge Base for Agent
        agent_id = "6c838adf-c8f0-411e-848c-f5101f94cab1"
        kb_docs_res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base/documents", headers=headers)
        assert kb_docs_res.status_code == 200, f"KB docs failed: {kb_docs_res.text}"
        docs_data = unwrap(kb_docs_res)
        docs = docs_data.get("items", []) if isinstance(docs_data, dict) else docs_data
        print(f"✓ 12. Verified Knowledge Base documents for agent: {len(docs)} documents attached.")

        kb_kpi_res = await client.get(f"/apis/v1/agents/{agent_id}/knowledge-base", headers=headers)
        assert kb_kpi_res.status_code == 200, f"KB KPIs failed: {kb_kpi_res.text}"
        kb_info = unwrap(kb_kpi_res)
        kpis = kb_info.get("stats", {})
        print(
            f"✓ 13. Verified Knowledge Base KPIs: total_documents={kpis.get('total_documents')}, "
            f"indexed={kpis.get('indexed_documents')}, health={kpis.get('indexing_health_pct')}%"
        )

        # 9. Verify Frontend SSR pages on demo
        demo_pages = ["/dashboard", "/dashboard/roles", "/dashboard/users", f"/dashboard/agents/{agent_id}"]
        for path in demo_pages:
            page_res = await client.get(path, headers=headers, cookies=cookies)
            assert page_res.status_code == 200, f"Demo SSR page {path} returned {page_res.status_code}"
            print(f"✓ 14. Verified Demo SSR page '{path}' -> HTTP 200")


async def main():
    await run_landlord_tests()
    await run_demo_tests()
    print("\n" + "=" * 60)
    print("ALL TESTS IN DEMO AND LANDLORD PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == "__main__":
    asyncio.run(main())
