import type {
  BuilderEdge,
  BuilderNode,
  BuilderNodeType,
  WorkflowGraphPayload,
} from "../types";

export const DEFAULT_NODES: BuilderNode[] = [
  {
    id: "trigger-1",
    type: "trigger",
    position: { x: 60, y: 180 },
    data: { label: "User Input", triggerType: "chat" },
  },
  {
    id: "llm-1",
    type: "llm",
    position: { x: 350, y: 180 },
    data: {
      label: "Primary Agent",
      model: "gpt-4o",
      systemPrompt: "You are a helpful AI assistant.",
      temperature: 0.2,
    },
  },
  {
    id: "output-1",
    type: "output",
    position: { x: 640, y: 180 },
    data: { label: "Final Response", format: "markdown" },
  },
];

export const DEFAULT_EDGES: BuilderEdge[] = [
  { id: "edge-trigger-llm", source: "trigger-1", target: "llm-1" },
  { id: "edge-llm-output", source: "llm-1", target: "output-1" },
];

export function serializeGraph(nodes: BuilderNode[], edges: BuilderEdge[]): WorkflowGraphPayload {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: (n.type || "llm") as BuilderNodeType,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      data: Object.fromEntries(
        Object.entries(n.data || {}).filter(
          ([k]) => k !== "executionStatus" && k !== "executionDurationMs"
        )
      ),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      label: typeof e.label === "string" ? e.label : null,
    })),
  };
}

export function hydrateGraph(graph?: WorkflowGraphPayload | null): {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
} {
  if (!graph || !Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    return { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES };
  }
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position || { x: 0, y: 0 },
      data: (n.data || { label: n.type }) as BuilderNode["data"],
    })),
    edges: (graph.edges || []).map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      label: e.label ?? undefined,
    })),
  };
}

/** Default `data` for a freshly added node of the given type. */
export function buildNodeDefaults(
  type: BuilderNodeType,
  defaultModelId: string
): BuilderNode["data"] {
  const defaults: Record<BuilderNodeType, BuilderNode["data"]> = {
    trigger: { label: "User Input", triggerType: "chat" },
    llm: {
      label: "LLM Step",
      model: defaultModelId,
      systemPrompt: "You are a helpful AI assistant.",
      temperature: 0.2,
    },
    knowledge_base: {
      label: "Knowledge Base",
      topK: 5,
      similarityThreshold: 0.25,
      ragPolicy: "auto",
    },
    condition: { label: "Condition", operator: "contains", value: "billing" },
    tool: {
      label: "HTTP Tool",
      method: "POST",
      url: "https://api.example.com/webhook",
    },
    output: { label: "Final Response", format: "markdown" },
  };
  return defaults[type];
}

/**
 * Simple topological left-to-right BFS layering. Returns a new node array
 * with positions recomputed; nodes/edges are not mutated.
 */
export function autoLayoutNodes(nodes: BuilderNode[], edges: BuilderEdge[]): BuilderNode[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  nodes.forEach((n) => {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  });
  edges.forEach((e) => {
    if (adj.has(e.source) && inDegree.has(e.target)) {
      adj.get(e.source)!.push(e.target);
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
    }
  });

  const queue: string[] = [];
  inDegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });
  const layers = new Map<string, number>();
  queue.forEach((id) => layers.set(id, 0));

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const layer = layers.get(curr) ?? 0;
    for (const nxt of adj.get(curr) || []) {
      layers.set(nxt, Math.max(layers.get(nxt) ?? 0, layer + 1));
      inDegree.set(nxt, (inDegree.get(nxt) ?? 1) - 1);
      if ((inDegree.get(nxt) ?? 0) <= 0) {
        queue.push(nxt);
      }
    }
  }

  const byLayer = new Map<number, BuilderNode[]>();
  nodes.forEach((n) => {
    const l = layers.get(n.id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l)!.push(n);
  });

  return nodes.map((n) => {
    const l = layers.get(n.id) ?? 0;
    const group = byLayer.get(l) || [n];
    const idx = group.findIndex((item) => item.id === n.id);
    return {
      ...n,
      position: {
        x: 60 + l * 290,
        y: 80 + idx * 160,
      },
    };
  });
}
