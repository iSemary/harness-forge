import {
  Webhook,
  Braces,
  Bot,
  Cpu,
  Brain,
  Wrench,
  FlaskConical,
  GitBranch,
  MessageSquare,
  Mail,
  Plus,
  type LucideIcon,
} from "lucide-react";

export type WorkflowNodeType = "trigger" | "action" | "agent" | "router" | "add";

export const STAGE_WIDTH = 1440;
export const STAGE_HEIGHT = 640;

export interface WorkflowPort {
  x: number;
  y: number;
}

export interface WorkflowNodeData {
  id: string;
  type: WorkflowNodeType;
  label: string;
  title?: string;
  subtitle?: string;
  icon: LucideIcon;
  x: number;
  y: number;
  width: number;
  height: number;
  inputPort?: WorkflowPort;
  outputPorts?: WorkflowPort[];
  cluster: "left" | "right";
  order: number;
}

export interface SubHandleData {
  id: string;
  label: string;
  tooltip: string;
  icon: LucideIcon;
  x: number;
  y: number;
}

export interface WorkflowEdgeData {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  from: WorkflowPort;
  to: WorkflowPort;
  isCenterBridge?: boolean;
  order: number;
}

// Cubic bezier path calculation helper (horizontal tangents at both endpoints)
export function getBezierPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  curvature = 0.5
): string {
  const dx = to.x - from.x;
  const cp1x = from.x + dx * curvature;
  const cp1y = from.y;
  const cp2x = to.x - dx * curvature;
  const cp2y = to.y;
  return `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;
}

// Fixed 1440x640 Stage Layout
// Left cluster: X = 20 to 343 (Agent right edge at 343)
// Clear center corridor: X = 343 to 1095 (752px clear space for headline & subtitle)
// Right cluster: X = 1095 to 1406 (Router left edge at 1095, Add step safely at 1350..1406)
export const WORKFLOW_NODES: WorkflowNodeData[] = [
  // Left Cluster: Trigger, Prepare data, Agent
  {
    id: "trigger",
    type: "trigger",
    label: "New request",
    icon: Webhook,
    x: 20,
    y: 280,
    width: 76,
    height: 76,
    outputPorts: [{ x: 96, y: 318 }],
    cluster: "left",
    order: 0,
  },
  {
    id: "prepare",
    type: "action",
    label: "Prepare data",
    icon: Braces,
    x: 115,
    y: 170,
    width: 76,
    height: 76,
    inputPort: { x: 115, y: 208 },
    outputPorts: [{ x: 191, y: 208 }],
    cluster: "left",
    order: 1,
  },
  {
    id: "agent",
    type: "agent",
    label: "Support Agent",
    title: "Support Agent",
    subtitle: "Autonomous Core",
    icon: Bot,
    x: 195,
    y: 255,
    width: 148,
    height: 78,
    inputPort: { x: 195, y: 294 },
    outputPorts: [{ x: 343, y: 294 }],
    cluster: "left",
    order: 2,
  },

  // Right Cluster: Router, Notify team, Send reply, Add step
  {
    id: "router",
    type: "router",
    label: "Needs approval?",
    icon: GitBranch,
    x: 1095,
    y: 255,
    width: 76,
    height: 76,
    inputPort: { x: 1095, y: 293 },
    outputPorts: [
      { x: 1171, y: 279 }, // Top branch to Notify
      { x: 1171, y: 307 }, // Bottom branch to Reply
    ],
    cluster: "right",
    order: 3,
  },
  {
    id: "notify",
    type: "action",
    label: "Notify team",
    icon: MessageSquare,
    x: 1235,
    y: 160,
    width: 76,
    height: 76,
    inputPort: { x: 1235, y: 198 },
    outputPorts: [{ x: 1311, y: 198 }],
    cluster: "right",
    order: 4,
  },
  {
    id: "reply",
    type: "action",
    label: "Send reply",
    icon: Mail,
    x: 1235,
    y: 360,
    width: 76,
    height: 76,
    inputPort: { x: 1235, y: 398 },
    cluster: "right",
    order: 5,
  },
  {
    id: "add_step",
    type: "add",
    label: "",
    icon: Plus,
    x: 1350,
    y: 170,
    width: 56,
    height: 56,
    inputPort: { x: 1350, y: 198 },
    cluster: "right",
    order: 6,
  },
];

// 4 Sub-handles hanging under Agent node (bottom of agent is at Y=333, handles hang at Y=380)
export const AGENT_SUB_HANDLES: SubHandleData[] = [
  {
    id: "model",
    label: "Model",
    tooltip: "Model: Claude 3.5 Sonnet / GPT-4o Multi-LLM Routing",
    icon: Cpu,
    x: 214,
    y: 380,
  },
  {
    id: "memory",
    label: "Memory",
    tooltip: "Memory: Vector RAG & Redis Context Store",
    icon: Brain,
    x: 250,
    y: 380,
  },
  {
    id: "tools",
    label: "Tools",
    tooltip: "Tools: Custom Tools, Webhooks & Database Connectors",
    icon: Wrench,
    x: 286,
    y: 380,
  },
  {
    id: "evals",
    label: "Evals",
    tooltip: "Evals: Automated Accuracy, Guardrails & Latency Checks",
    icon: FlaskConical,
    x: 322,
    y: 380,
  },
];

export const WORKFLOW_EDGES: WorkflowEdgeData[] = [
  {
    id: "edge-1",
    fromNodeId: "trigger",
    toNodeId: "prepare",
    from: { x: 96, y: 318 },
    to: { x: 115, y: 208 },
    order: 0,
  },
  {
    id: "edge-2",
    fromNodeId: "prepare",
    toNodeId: "agent",
    from: { x: 191, y: 208 },
    to: { x: 195, y: 294 },
    order: 1,
  },
  {
    id: "edge-3",
    fromNodeId: "agent",
    toNodeId: "router",
    from: { x: 343, y: 294 },
    to: { x: 1095, y: 293 },
    isCenterBridge: true,
    order: 2,
  },
  {
    id: "edge-4",
    fromNodeId: "router",
    toNodeId: "notify",
    from: { x: 1171, y: 279 },
    to: { x: 1235, y: 198 },
    order: 3,
  },
  {
    id: "edge-5",
    fromNodeId: "router",
    toNodeId: "reply",
    from: { x: 1171, y: 307 },
    to: { x: 1235, y: 398 },
    order: 4,
  },
  {
    id: "edge-6",
    fromNodeId: "notify",
    toNodeId: "add_step",
    from: { x: 1311, y: 198 },
    to: { x: 1350, y: 198 },
    order: 5,
  },
];

// Dev-only assertion validating edge endpoints against node port coordinates (<= 1px)
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  WORKFLOW_EDGES.forEach((edge) => {
    const source = WORKFLOW_NODES.find((n) => n.id === edge.fromNodeId);
    const target = WORKFLOW_NODES.find((n) => n.id === edge.toNodeId);
    if (source && source.outputPorts) {
      const match = source.outputPorts.some(
        (p) => Math.hypot(p.x - edge.from.x, p.y - edge.from.y) <= 1
      );
      if (!match) {
        console.warn(
          `[Workflow Assertion] Edge ${edge.id} from (${edge.from.x}, ${edge.from.y}) does not match source ${source.id} port!`
        );
      }
    }
    if (target && target.inputPort) {
      const dist = Math.hypot(target.inputPort.x - edge.to.x, target.inputPort.y - edge.to.y);
      if (dist > 1) {
        console.warn(
          `[Workflow Assertion] Edge ${edge.id} to (${edge.to.x}, ${edge.to.y}) is ${dist}px from target ${target.id} port!`
        );
      }
    }
  });
}
