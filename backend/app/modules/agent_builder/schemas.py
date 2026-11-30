from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

BuilderNodeType = Literal[
    "trigger",
    "llm",
    "knowledge_base",
    "condition",
    "tool",
    "output",
]


class WorkflowPosition(BaseModel):
    x: float = 0.0
    y: float = 0.0


class WorkflowNode(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    type: BuilderNodeType
    position: WorkflowPosition = Field(default_factory=WorkflowPosition)
    data: dict[str, Any] = Field(default_factory=dict)


class WorkflowEdge(BaseModel):
    id: str = Field(..., min_length=1, max_length=160)
    source: str = Field(..., min_length=1, max_length=120)
    target: str = Field(..., min_length=1, max_length=120)
    sourceHandle: str | None = None
    targetHandle: str | None = None
    label: str | None = None


class WorkflowGraph(BaseModel):
    nodes: list[WorkflowNode] = Field(default_factory=list)
    edges: list[WorkflowEdge] = Field(default_factory=list)
    viewport: dict[str, float] | None = None


class CopilotHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class CopilotRequest(BaseModel):
    agent_id: UUID | None = None
    prompt: str = Field(..., min_length=1, max_length=4000)
    current_graph: WorkflowGraph = Field(default_factory=WorkflowGraph)
    history: list[CopilotHistoryItem] = Field(default_factory=list)
    model: str = Field(default="gpt-4o", min_length=1, max_length=120)
    provider: str | None = None


class CopilotResponse(BaseModel):
    reply: str
    graph: WorkflowGraph
    changes_summary: list[str] = Field(default_factory=list)
    provider_mode: Literal["live", "simulated"] = "simulated"


class WorkflowTestRequest(BaseModel):
    agent_id: UUID | None = None
    prompt: str = Field(..., min_length=1, max_length=4000)
    graph: WorkflowGraph
    history: list[CopilotHistoryItem] = Field(default_factory=list)
    model: str | None = None
    provider: str | None = None


class NodeExecutionTrace(BaseModel):
    node_id: str
    node_type: BuilderNodeType
    label: str
    status: Literal["completed", "skipped", "error"]
    duration_ms: int = 0
    output_preview: str = ""
    error: str | None = None


class WorkflowTestResponse(BaseModel):
    reply: str
    traces: list[NodeExecutionTrace] = Field(default_factory=list)
    provider_mode: Literal["live", "simulated"] = "simulated"
    total_duration_ms: int = 0
    tokens_used: int = 0
