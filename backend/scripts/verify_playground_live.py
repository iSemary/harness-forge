import json
import sys

import httpx

BASE_URL = "http://demo.harness-forge.test:8085"
HEADERS_BASE = {
    "Host": "demo.harness-forge.test",
    "X-Tenant-Slug": "demo",
}


def main():
    print("=" * 70)
    print("Agent Playground Live Stack End-to-End Verification")
    print("=" * 70)

    with httpx.Client(base_url=BASE_URL, headers=HEADERS_BASE, timeout=60.0) as client:
        # 1. Login to demo workspace
        print("\n1. Logging into demo workspace (admin@harness-forge.test)...")
        login_resp = client.post(
            "/apis/v1/auth/login",
            json={"email": "admin@harness-forge.test", "password": "Password123!"},
        )
        if login_resp.status_code != 200:
            print(f"❌ Login failed ({login_resp.status_code}): {login_resp.text}")
            sys.exit(1)

        token = login_resp.json()["data"]["access_token"]
        auth_headers = {
            **HEADERS_BASE,
            "Authorization": f"Bearer {token}",
        }
        print("✅ Logged in successfully. Token acquired.")

        # 2. Get demo agent
        print("\n2. Discovering demo agents...")
        agents_resp = client.get("/apis/v1/agents", headers=auth_headers)
        if agents_resp.status_code != 200:
            print(f"❌ Failed to fetch agents ({agents_resp.status_code}): {agents_resp.text}")
            sys.exit(1)

        agents_data = agents_resp.json()["data"]
        items = agents_data.get("items", agents_data) if isinstance(agents_data, dict) else agents_data
        if not items:
            print("❌ No agents found in demo workspace.")
            sys.exit(1)

        agent = items[0]
        agent_id = agent["id"]
        print(f"✅ Found agent: '{agent['name']}' (UUID: {agent_id}, Model: {agent.get('model', 'gpt-4o')})")

        # 3. List existing sessions
        print("\n3. Listing existing playground sessions...")
        sessions_resp = client.get(
            f"/apis/v1/agents/{agent_id}/playground/sessions",
            headers=auth_headers,
        )
        if sessions_resp.status_code != 200:
            print(f"❌ Failed to list playground sessions ({sessions_resp.status_code}): {sessions_resp.text}")
            sys.exit(1)

        existing_sessions = sessions_resp.json()["data"]
        print(f"✅ Existing sessions count: {len(existing_sessions)}")

        # 4. Create a new playground session
        print("\n4. Creating a new playground session thread...")
        create_resp = client.post(
            f"/apis/v1/agents/{agent_id}/playground/sessions",
            headers=auth_headers,
            json={"title": "E2E Live Verification Chat", "config_json": {"rag_mode": "auto"}},
        )
        if create_resp.status_code != 200:
            print(f"❌ Failed to create session ({create_resp.status_code}): {create_resp.text}")
            sys.exit(1)

        session_id = create_resp.json()["data"]["id"]
        print(f"✅ Created session: {session_id}")

        # 5. Stream Turn 1: Casual greeting (Smart RAG Gating should skip retrieval)
        print("\n5. Testing Turn 1: Casual greeting ('Hello there!')...")
        with client.stream(
            "POST",
            f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}/turns/stream",
            headers=auth_headers,
            json={"prompt": "Hello there!", "rag_mode": "auto"},
        ) as response:
            if response.status_code != 200:
                print(f"❌ Turn 1 stream failed ({response.status_code}): {response.text}")
                sys.exit(1)

            turn1_events = []
            turn1_text_deltas = []
            for line in response.iter_lines():
                line = line.strip()
                if not line or not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                try:
                    ev = json.loads(data_str)
                    turn1_events.append(ev)
                    if ev.get("event") == "delta":
                        turn1_text_deltas.append(ev.get("data", {}).get("text", ""))
                except Exception:
                    pass

        metadata_ev1 = next((e for e in turn1_events if e.get("event") == "metadata"), None)
        done_ev1 = next((e for e in turn1_events if e.get("event") == "done"), None)

        assert metadata_ev1 is not None, "Metadata event missing from Turn 1"
        assert done_ev1 is not None, "Done event missing from Turn 1"

        rag_meta1 = metadata_ev1["data"]["rag_decision"]
        full_text1 = "".join(turn1_text_deltas)
        print(f"   Turn 1 response streamed: \"{full_text1[:80]}...\"")
        print(f"   RAG Decision: Triggered={rag_meta1['triggered']}, Reason=\"{rag_meta1['reason']}\"")
        assert not rag_meta1["triggered"], "RAG should have been skipped for greeting"
        print("✅ Turn 1 verified: Smart RAG Gating successfully skipped retrieval for greeting.")

        # 6. Stream Turn 2: Domain Knowledge Query (Smart RAG Gating should trigger search)
        print("\n6. Testing Turn 2: Domain Query ('Explain the role and instructions for this agent')...")
        with client.stream(
            "POST",
            f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}/turns/stream",
            headers=auth_headers,
            json={"prompt": "Explain the role and instructions for this agent", "rag_mode": "auto"},
        ) as response:
            if response.status_code != 200:
                print(f"❌ Turn 2 stream failed ({response.status_code}): {response.text}")
                sys.exit(1)

            turn2_events = []
            turn2_text_deltas = []
            for line in response.iter_lines():
                line = line.strip()
                if not line or not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                try:
                    ev = json.loads(data_str)
                    turn2_events.append(ev)
                    if ev.get("event") == "delta":
                        turn2_text_deltas.append(ev.get("data", {}).get("text", ""))
                except Exception:
                    pass

        metadata_ev2 = next((e for e in turn2_events if e.get("event") == "metadata"), None)
        done_ev2 = next((e for e in turn2_events if e.get("event") == "done"), None)

        assert metadata_ev2 is not None, "Metadata event missing from Turn 2"
        assert done_ev2 is not None, "Done event missing from Turn 2"

        rag_meta2 = metadata_ev2["data"]["rag_decision"]
        exec_id2 = done_ev2["data"]["execution_id"]
        run_code2 = done_ev2["data"]["run_code"]
        print(f"   Turn 2 RAG Decision: Triggered={rag_meta2['triggered']}, Reason=\"{rag_meta2['reason']}\"")
        print(f"   Execution ID: {exec_id2}, Run Code: {run_code2}")
        print("✅ Turn 2 verified: Telemetry and execution records generated.")

        # 7. Check Execution in /apis/v1/executions
        print("\n7. Verifying linked execution in executions API...")
        exec_resp = client.get(f"/apis/v1/executions/{exec_id2}", headers=auth_headers)
        if exec_resp.status_code != 200:
            print(f"❌ Failed to fetch execution ({exec_resp.status_code}): {exec_resp.text}")
            sys.exit(1)

        exec_data = exec_resp.json()["data"]
        assert exec_data["trigger_type"] == "playground", (
            f"Expected trigger_type='playground', got {exec_data['trigger_type']}"
        )
        assert exec_data["status"] == "completed", f"Expected status='completed', got {exec_data['status']}"
        print(
            f"✅ Execution verified: Run code: {exec_data['run_code']}, "
            f"trigger_type: {exec_data['trigger_type']}, status: {exec_data['status']}"
        )

        # 8. Test Save Overrides back to Agent
        print("\n8. Testing Save Overrides back to Agent definition...")
        save_resp = client.post(
            f"/apis/v1/agents/{agent_id}/playground/save-overrides",
            headers=auth_headers,
            json={
                "model": "gpt-4o",
                "temperature": 0.35,
                "system_prompt": agent.get("system_prompt", "") or "Updated system prompt from E2E test.",
            },
        )
        if save_resp.status_code != 200:
            print(f"❌ Failed to save overrides ({save_resp.status_code}): {save_resp.text}")
            sys.exit(1)

        save_result = save_resp.json()["data"]
        assert save_result["temperature"] == 0.35
        print(
            f"✅ Overrides successfully saved to agent: Model={save_result['model']}, "
            f"Temp={save_result['temperature']}"
        )

        # 9. Verify Frontend Agent Details Page loads with 200 OK
        print("\n9. Testing Frontend Agent Detail Page HTTP 200...")
        fe_resp = client.get(f"/dashboard/agents/{agent_id}")
        assert fe_resp.status_code == 200, f"Frontend returned {fe_resp.status_code}"
        print("✅ Frontend page loads with HTTP 200 OK.")

        # 10. Clean up test session
        print("\n10. Cleaning up test session...")
        del_resp = client.delete(
            f"/apis/v1/agents/{agent_id}/playground/sessions/{session_id}",
            headers=auth_headers,
        )
        assert del_resp.status_code == 200
        print("✅ Test session cleaned up successfully.")

    print("\n" + "=" * 70)
    print("ALL PLAYGROUND LIVE VERIFICATIONS PASSED SUCCESSFULLY!")
    print("=" * 70)


if __name__ == "__main__":
    main()
