import {
  Sparkles,
  Database,
  Activity,
  Bot,
  Cpu,
  Boxes,
  Zap,
  BarChart3,
  Server,
  Terminal,
  Layers,
  Code2,
  Workflow,
  ShieldCheck,
  Rocket,
  Sliders,
  Share2,
  type LucideIcon,
} from "lucide-react";

export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Audience", href: "#audience" },
  { label: "Principles", href: "#principles" },
];

export interface HeroBadge {
  icon: LucideIcon;
  label: string;
}

export const HERO_BADGES: HeroBadge[] = [
  {
    icon: Sparkles,
    label: "Visual Studio & Natural Language Config",
  },
  {
    icon: Database,
    label: "Hybrid Memory & Vector RAG Harnesses",
  },
  {
    icon: Activity,
    label: "Real-Time Telemetry & Sub-Second Runtime",
  },
];

export interface HowItWorksStep {
  step: string;
  title: string;
  description: string;
  previewType: "prompt" | "metrics" | "status";
}

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    step: "01",
    title: "Describe or design your agent",
    description:
      "Define system instructions, choose reasoning patterns, or assemble modular agent graphs visually or with custom TypeScript & Python code.",
    previewType: "prompt",
  },
  {
    step: "02",
    title: "Connect tools, memory and model",
    description:
      "Equip your agent with custom API tools, vector-backed long-term memory, and multi-provider LLM failover in a sandboxed runtime environment.",
    previewType: "metrics",
  },
  {
    step: "03",
    title: "Deploy, monitor and improve",
    description:
      "Ship with one-click Docker or Kubernetes deployment. Track execution traces, token costs, and latency in real time with automated evals.",
    previewType: "status",
  },
];

export interface CoreFeature {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  bullets: string[];
}

export const CORE_FEATURES: CoreFeature[] = [
  {
    id: "agent-studio",
    icon: Workflow,
    title: "Agent Studio",
    description:
      "Visual builder, natural-language configuration, prompt and instruction editor, custom code, model and provider config, and tool management.",
    bullets: [
      "Interactive node graph canvas",
      "Dynamic prompt templates & instruction variables",
      "Multi-provider LLM model switcher",
    ],
  },
  {
    id: "agent-runtime",
    icon: Zap,
    title: "Agent Runtime",
    description:
      "High-performance execution engine handling LLM calls, tool calling, execution loops, context management, memory, retries, and long-running tasks.",
    bullets: [
      "Sub-millisecond execution harness",
      "Automatic failover & retry strategies",
      "Background worker & async task queues",
    ],
  },
  {
    id: "tools-integrations",
    icon: Boxes,
    title: "Tools & Integrations",
    description:
      "Built-in tools, custom sandboxed tools, REST/GraphQL API integrations, database connections, and an extensible architecture.",
    bullets: [
      "Pre-built web search, bash & code execution",
      "SQL database connectors with read-only safeguards",
      "One-click OpenAPI / Swagger tool generation",
    ],
  },
  {
    id: "memory-context",
    icon: Database,
    title: "Memory & Context",
    description:
      "Conversation history, short-term working scratchpads, persistent long-term memory, and vector-backed RAG retrievers.",
    bullets: [
      "pgvector & hybrid keyword-vector indexing",
      "Sliding-window context compression",
      "Multi-tenant isolated memory partitions",
    ],
  },
  {
    id: "observability",
    icon: BarChart3,
    title: "Observability & Monitoring",
    description:
      "Granular logs, distributed traces, token and cost tracking, performance metrics, error monitoring, and continuous evals.",
    bullets: [
      "Step-by-step agent execution replay",
      "Real-time token & dollar spend metering",
      "Automated evaluation suites & regression guards",
    ],
  },
  {
    id: "deployment",
    icon: Server,
    title: "Deployment & Infrastructure",
    description:
      "Docker containers, self-hosted Kubernetes clusters, cloud deploys, secrets management, versioning, and API access to deployed agents.",
    bullets: [
      "Production-ready Docker & Helm charts",
      "Granular role-based access control (RBAC)",
      "Tenant-scoped API key issuance & rate limiting",
    ],
  },
];

export interface Audience {
  id: string;
  icon: LucideIcon;
  role: string;
  title: string;
  description: string;
  highlight: string;
}

export const TARGET_AUDIENCES: Audience[] = [
  {
    id: "entrepreneurs",
    icon: Rocket,
    role: "Individuals & Entrepreneurs",
    title: "Turn ideas into autonomous products",
    description:
      "Build independent AI assistants and autonomous workflows without DevOps friction. Use natural language prompts or visual graphs to launch in hours.",
    highlight: "Zero DevOps setup · Instant prototypes",
  },
  {
    id: "product-owners",
    icon: Sliders,
    role: "Product Owners",
    title: "Prototype and validate with speed",
    description:
      "Design and test agent personas, verify response qualities, and tune prompt constraints directly without waiting for dedicated sprint cycles.",
    highlight: "Visual prompt tuning · Fast feedback loops",
  },
  {
    id: "businesses",
    icon: ShieldCheck,
    role: "Businesses & Enterprises",
    title: "Enterprise control with row-level isolation",
    description:
      "Run agents on private infrastructure with strict multi-tenancy, granular RBAC, auditable trace logs, and total data sovereignty.",
    highlight: "PostgreSQL tenant isolation · Full RBAC",
  },
  {
    id: "developers",
    icon: Terminal,
    role: "Developers & AI Engineers",
    title: "Full programmatic control & typed SDKs",
    description:
      "Inspect every execution loop, hook into lifecycle events, customize agent harnesses, write sandboxed tools in TypeScript/Python, and run locally.",
    highlight: "Complete code control · Local-first DX",
  },
  {
    id: "teams",
    icon: Layers,
    role: "Startups & Engineering Teams",
    title: "Production scalability without vendor lock-in",
    description:
      "Standardize your company's agent architecture. Share reusable tools, track token budgets per tenant, and deploy containerized microservices.",
    highlight: "Centralized tool registry · Cost governance",
  },
];

export interface Principle {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const CORE_PRINCIPLES: Principle[] = [
  {
    icon: Sparkles,
    title: "Accessible",
    description: "Visual builders and natural language alongside code for any team skill level.",
  },
  {
    icon: Terminal,
    title: "Developer First",
    description: "Clean APIs, typed SDKs, git-friendly configs, and local-first execution.",
  },
  {
    icon: Code2,
    title: "Open Source",
    description: "Full architectural transparency, self-hostable anywhere with zero lock-in.",
  },
  {
    icon: Zap,
    title: "Production Ready",
    description: "Built-in error boundaries, resilient retry loops, and sub-second execution.",
  },
  {
    icon: Sliders,
    title: "Flexible",
    description: "Pluggable LLM providers, runtimes, vector stores, and execution strategies.",
  },
  {
    icon: Server,
    title: "Portable",
    description: "Export as Docker containers, Kubernetes pods, or standalone services.",
  },
  {
    icon: Share2,
    title: "Extensible",
    description: "Add any custom tool, API bridge, memory retriever, or eval benchmark.",
  },
];

export interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Agent Studio", href: "#features" },
      { label: "Agent Runtime", href: "#features" },
      { label: "Tools & Integrations", href: "#features" },
      { label: "Observability", href: "#features" },
      { label: "Deployment", href: "#features" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "For Developers", href: "#audience" },
      { label: "For Product Teams", href: "#audience" },
      { label: "For Enterprises", href: "#audience" },
      { label: "Multi-Tenant Architecture", href: "http://demo.harness-forge.test" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "https://github.com/isemary/harness-forge" },
      { label: "API Reference", href: "/apis/v1" },
      { label: "GitHub Repository", href: "https://github.com/isemary/harness-forge" },
      { label: "Architecture Guide", href: "https://github.com/isemary/harness-forge#readme" },
    ],
  },
  {
    title: "Community & Legal",
    links: [
      { label: "Apache 2.0 License", href: "https://github.com/isemary/harness-forge/blob/master/LICENSE" },
      { label: "Security Policy", href: "https://github.com/isemary/harness-forge" },
      { label: "Contributing", href: "https://github.com/isemary/harness-forge" },
    ],
  },
];
