"""
Runtime execution subsystem for HarnessForge agents.
"""
from typing import Any


class AgentRuntime:
    """Base interface for agent task dispatching and execution."""

    async def execute_task(self, agent_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "status": "completed",
            "output": f"Executed agent task {agent_id}",
        }


runtime = AgentRuntime()
