import api, { type ApiAxiosResponse } from "@/lib/api";

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface TableParams {
  page?: number;
  per_page?: number;
  search?: string;
  sort_by?: string | null;
  sort_direction?: "asc" | "desc";
  trashed?: "without" | "with" | "only";
  [key: string]: unknown;
}

export interface ProjectRow {
  id: string;
  uuid: string;
  name: string;
  slug: string;
  description?: string | null;
  environment: "development" | "staging" | "production";
  status: "active" | "paused" | "archived";
  repo_url?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface AgentRow {
  id: string;
  uuid: string;
  project_id?: string | null;
  name: string;
  role: string;
  model: string;
  status: "active" | "draft" | "inactive";
  system_prompt?: string | null;
  temperature: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface ExecutionRow {
  id: string;
  uuid: string;
  project_id?: string | null;
  agent_id?: string | null;
  run_code: string;
  trigger_type: "manual" | "api" | "schedule" | "webhook";
  status: "completed" | "running" | "failed" | "queued";
  tokens_used: number;
  duration_ms: number;
  cost_usd: number;
  summary?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface TenantRow {
  id: string;
  uuid: string;
  name: string;
  slug: string;
  plan: string;
  is_active: boolean;
  settings?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface ActivityLogRow {
  id: string;
  actor_email: string;
  auditable_type: string;
  auditable_id: string;
  event: string;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  title: string;
  body: string;
  level: "info" | "success" | "warning" | "error";
  action_url?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface DashboardOverviewData {
  stats: {
    projects_count: number;
    active_agents_count: number;
    executions_count: number;
    tokens_total: number;
    success_rate: number;
    avg_duration_ms: number;
  };
  chart: Array<{
    date: string;
    executions: number;
    tokens: number;
    failed: number;
  }>;
  recent_executions: ExecutionRow[];
  recent_projects: ProjectRow[];
}

function buildListParams(params?: TableParams): Record<string, unknown> {
  if (!params) return {};
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "" && v !== "all") {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

async function listResource<T>(path: string, params?: TableParams): Promise<PaginatedResponse<T>> {
  const res = (await api.get<T[]>(path, {
    params: buildListParams(params),
  })) as ApiAxiosResponse<T[]>;
  const rows = Array.isArray(res.data) ? res.data : [];
  const meta = (res.apiMeta as unknown as PaginationMeta | undefined) ?? {
    current_page: 1,
    last_page: 1,
    per_page: rows.length || 10,
    total: rows.length,
  };
  return { data: rows, meta };
}

function makeCrudResource<T extends { uuid: string }>(basePath: string) {
  return {
    list: (params?: TableParams) => listResource<T>(basePath, params),
    create: async (payload: Record<string, unknown>) => {
      const res = await api.post<T>(basePath, payload);
      return res.data;
    },
    update: async (id: string, payload: Record<string, unknown>) => {
      const res = await api.put<T>(`${basePath}/${id}`, payload);
      return res.data;
    },
    remove: async (id: string) => {
      await api.delete(`${basePath}/${id}`);
    },
    bulkDelete: async (ids: string[]) => {
      await api.post(`${basePath}/bulk-delete`, { ids });
    },
    restore: async (id: string) => {
      await api.post(`${basePath}/${id}/restore`);
    },
    forceDelete: async (id: string) => {
      await api.delete(`${basePath}/${id}/force`);
    },
    exportCsv: async (params?: TableParams): Promise<Blob> => {
      const res = await api.get<Blob>(`${basePath}/export`, {
        params: buildListParams(params),
        responseType: "blob",
        dedupe: false,
      });
      return res.data;
    },
    importCsv: async (file: File): Promise<{ imported: number; errors: string[] }> => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post<{ imported: number; errors: string[] }>(
        `${basePath}/import`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      return res.data;
    },
  };
}

export const projectsApi = makeCrudResource<ProjectRow>("/projects");
export const agentsApi = makeCrudResource<AgentRow>("/agents");
export const executionsApi = makeCrudResource<ExecutionRow>("/executions");
export const tenantsApi = makeCrudResource<TenantRow>("/tenants");

export async function getDashboardOverview(): Promise<DashboardOverviewData> {
  const res = await api.get<DashboardOverviewData>("/dashboard/overview");
  return res.data;
}

export async function getTenantSettings(): Promise<Record<string, unknown>> {
  const res = await api.get<Record<string, unknown>>("/settings");
  return res.data ?? {};
}

export async function updateTenantSettings(
  settings: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await api.put<Record<string, unknown>>("/settings", { settings });
  return res.data ?? {};
}

export async function listActivityLogs(
  auditableType: string,
  auditableId: string
): Promise<ActivityLogRow[]> {
  const res = await api.get<ActivityLogRow[]>("/activity-logs", {
    params: { auditable_type: auditableType, auditable_id: auditableId },
  });
  return Array.isArray(res.data) ? res.data : [];
}

export async function listNotifications(): Promise<NotificationRow[]> {
  const res = await api.get<NotificationRow[]>("/notifications");
  return Array.isArray(res.data) ? res.data : [];
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post("/notifications/read-all");
}
