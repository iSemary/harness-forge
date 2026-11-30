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
  database?: string;
  is_active: boolean;
  settings?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface ActivityLogRow {
  id: string;
  uuid?: string;
  tenant_id?: string | null;
  actor_id?: string | null;
  actor_name?: string | null;
  actor_email: string;
  user?: {
    id?: string | null;
    name: string;
    email: string;
  } | null;
  auditable_type: string;
  type?: string;
  auditable_id: string;
  type_id?: string;
  event: string;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  url?: string | null;
  created_at: string;
}

export interface ActivityLogStats {
  total: number;
  today: number;
  created: number;
  updated: number;
  deleted: number;
}

export interface ActivityLogFacetOption {
  value: string;
  label: string;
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
      if (Array.isArray(v)) {
        if (v.length > 0) {
          cleaned[k] = v.filter(Boolean).join(",");
        }
      } else {
        cleaned[k] = v;
      }
    }
  }
  return cleaned;
}

async function listResource<T>(path: string, params?: TableParams): Promise<PaginatedResponse<T>> {
  const res = (await api.get<T[]>(path, {
    params: buildListParams(params),
  })) as ApiAxiosResponse<T[]>;
  const rawRows = Array.isArray(res.data) ? res.data : [];
  const rows = rawRows.map((r: any) => ({
    ...r,
    uuid: (r && typeof r === "object" ? r.uuid || r.id : "") as string,
    id: (r && typeof r === "object" ? r.id || r.uuid : "") as string,
  })) as T[];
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
    get: async (id: string): Promise<T> => {
      const res = await api.get<T>(`${basePath}/${id}`);
      const row = ((res.data as any)?.data ?? res.data) as any;
      if (row && typeof row === "object") {
        row.uuid = row.uuid || row.id;
        row.id = row.id || row.uuid;
      }
      return row as T;
    },
    create: async (payload: Record<string, unknown>) => {
      const res = await api.post<T>(basePath, payload);
      const row = res.data as any;
      if (row && typeof row === "object") {
        row.uuid = row.uuid || row.id;
        row.id = row.id || row.uuid;
      }
      return row as T;
    },
    update: async (id: string, payload: Record<string, unknown>) => {
      const res = await api.put<T>(`${basePath}/${id}`, payload);
      const row = res.data as any;
      if (row && typeof row === "object") {
        row.uuid = row.uuid || row.id;
        row.id = row.id || row.uuid;
      }
      return row as T;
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
  auditableType?: string,
  auditableId?: string,
  page = 1,
  perPage = 10
): Promise<ActivityLogRow[]> {
  const res = await api.get<ActivityLogRow[]>("/activity-logs", {
    params: {
      auditable_type: auditableType,
      auditable_id: auditableId,
      page,
      per_page: perPage,
    },
  });
  return Array.isArray(res.data) ? res.data : [];
}

export async function listActivityLogsTable(
  params?: TableParams
): Promise<PaginatedResponse<ActivityLogRow>> {
  return listResource<ActivityLogRow>("/activity-logs", params);
}

export async function getActivityLogStats(params?: TableParams): Promise<ActivityLogStats> {
  const res = await api.get<ActivityLogStats>("/activity-logs/statistics", {
    params: buildListParams(params),
  });
  return res.data;
}

export async function getActivityLogEventTypes(): Promise<ActivityLogFacetOption[]> {
  const res = await api.get<ActivityLogFacetOption[]>("/activity-logs/event-types");
  return Array.isArray(res.data) ? res.data : [];
}

export async function getActivityLogAuditableTypes(): Promise<ActivityLogFacetOption[]> {
  const res = await api.get<ActivityLogFacetOption[]>("/activity-logs/auditable-types");
  return Array.isArray(res.data) ? res.data : [];
}

export async function exportActivityLogs(params?: TableParams): Promise<Blob> {
  const res = await api.get<Blob>("/activity-logs/export", {
    params: buildListParams(params),
    responseType: "blob",
    dedupe: false,
  });
  return res.data;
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

export interface AIModelRow {
  id: string;
  uuid: string;
  model_id: string;
  name: string;
  provider: string;
  context_window: number;
  tier: string;
  capabilities: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface LandlordOverviewData {
  stats: {
    tenants_count: number;
    active_tenants_count: number;
    users_count: number;
    projects_count: number;
    agents_count: number;
    active_agents_count: number;
    models_count: number;
    active_models_count: number;
    executions_count: number;
    tokens_total: number;
    success_rate: number;
    avg_duration_ms: number;
  };
  tenants_by_plan: Record<string, number>;
  top_models: Array<{ model: string; count: number }>;
  chart: Array<{ date: string; executions: number; tokens: number; failed: number }>;
  recent_tenants: TenantRow[];
  recent_activity: Array<{
    id: string;
    actor_email: string;
    auditable_type: string;
    auditable_id: string;
    event: string;
    created_at: string;
  }>;
}

export interface LandlordUserRow {
  id: string;
  uuid: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_super_admin: boolean;
  memberships: Array<{
    tenant_id: string;
    tenant_name: string;
    tenant_slug: string;
    role: string;
  }>;
  created_at: string;
  updated_at: string;
}

export const landlordModelsApi = makeCrudResource<AIModelRow>("/landlord/models");

export async function listAIModels(params?: {
  page?: number;
  per_page?: number;
  search?: string;
  provider?: string;
  tier?: string;
}): Promise<PaginatedResponse<AIModelRow>> {
  const res = (await api.get<AIModelRow[]>("/models", {
    params: buildListParams(params as TableParams),
  })) as ApiAxiosResponse<AIModelRow[]>;
  const rows = Array.isArray(res.data) ? res.data : [];
  const meta = (res.apiMeta as unknown as PaginationMeta | undefined) ?? {
    current_page: params?.page ?? 1,
    last_page: 1,
    per_page: params?.per_page ?? 10,
    total: rows.length,
  };
  return { data: rows, meta };
}

export async function getAIModel(identifier: string): Promise<AIModelRow | null> {
  if (!identifier) return null;
  try {
    const res = await api.get<AIModelRow>(`/models/${encodeURIComponent(identifier)}`);
    return res.data;
  } catch {
    return null;
  }
}

export async function getLandlordOverview(): Promise<LandlordOverviewData> {
  const res = await api.get<LandlordOverviewData>("/landlord/overview");
  return res.data;
}

export async function listLandlordUsers(
  params?: TableParams
): Promise<PaginatedResponse<LandlordUserRow>> {
  return listResource<LandlordUserRow>("/landlord/users", params);
}

export async function listLandlordActivityLogs(
  params?: TableParams
): Promise<PaginatedResponse<ActivityLogRow>> {
  return listResource<ActivityLogRow>("/landlord/activity-logs", params);
}

export async function getLandlordActivityLogStats(
  params?: TableParams
): Promise<ActivityLogStats> {
  const res = await api.get<ActivityLogStats>("/landlord/activity-logs/statistics", {
    params: buildListParams(params),
  });
  return res.data;
}

export async function getLandlordActivityLogEventTypes(): Promise<ActivityLogFacetOption[]> {
  const res = await api.get<ActivityLogFacetOption[]>("/landlord/activity-logs/event-types");
  return Array.isArray(res.data) ? res.data : [];
}

export async function getLandlordActivityLogAuditableTypes(): Promise<ActivityLogFacetOption[]> {
  const res = await api.get<ActivityLogFacetOption[]>("/landlord/activity-logs/auditable-types");
  return Array.isArray(res.data) ? res.data : [];
}

export async function exportLandlordActivityLogs(params?: TableParams): Promise<Blob> {
  const res = await api.get<Blob>("/landlord/activity-logs/export", {
    params: buildListParams(params),
    responseType: "blob",
    dedupe: false,
  });
  return res.data;
}

export interface LanguageRow {
  id: string;
  uuid: string;
  code: string;
  name: string;
  native_name: string;
  is_rtl: boolean;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TranslationRow {
  id: string;
  uuid: string;
  group: string;
  key: string;
  language_code: string;
  value: string;
  created_at: string;
  updated_at: string;
}

export const landlordLanguagesApi = makeCrudResource<LanguageRow>("/landlord/languages");
export const listLandlordLanguages = landlordLanguagesApi.list;
export const createLandlordLanguage = landlordLanguagesApi.create;
export const updateLandlordLanguage = landlordLanguagesApi.update;
export const deleteLandlordLanguage = landlordLanguagesApi.remove;

export const landlordTranslationsApi = makeCrudResource<TranslationRow>("/landlord/translations");
export const listLandlordTranslations = landlordTranslationsApi.list;
export const createLandlordTranslation = landlordTranslationsApi.create;
export const updateLandlordTranslation = landlordTranslationsApi.update;
export const deleteLandlordTranslation = landlordTranslationsApi.remove;

// =============================================================================
// Cloud Connectors & Workspace Connections
// =============================================================================

export interface ConnectorCapability {
  name: string;
  title: string;
  description: string;
  required_scopes: string[];
  risk_level: "read" | "write" | "admin";
  requires_approval: boolean;
}

export interface CredentialFieldOption {
  label: string;
  value: string;
}

export interface CredentialFieldSchema {
  field: string;
  label: string;
  type: "text" | "password" | "textarea" | "select";
  required: boolean;
  placeholder?: string;
  secret?: boolean;
  helper_text?: string;
  default?: string;
  options?: CredentialFieldOption[];
}

export interface WorkspaceConnectionRow {
  id: string;
  uuid: string;
  workspace_id: string;
  tenant_id: string;
  connector_id: string;
  provider: string;
  display_name: string;
  status: "connected" | "not_connected" | "expired" | "error";
  scopes: string[];
  metadata: Record<string, any>;
  last_error?: string | null;
  connected_by?: string | null;
  connected_at?: string | null;
  last_used_at?: string | null;
  expires_at?: string | null;
  key_version?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CloudConnectorRow {
  id: string;
  uuid: string;
  provider: string;
  name: string;
  category: "developer_tools" | "cloud_providers" | "communication";
  authentication_type: "oauth2" | "credentials";
  description: string;
  default_scopes: string[];
  credential_schema: CredentialFieldSchema[];
  capabilities: ConnectorCapability[];
  is_configured: boolean;
  workspace_status: "connected" | "not_connected" | "expired" | "error";
  connections_count: number;
  connections: WorkspaceConnectionRow[];
}

export const cloudConnectorsApi = {
  list: async (params?: { category?: string; search?: string }): Promise<CloudConnectorRow[]> => {
    const res = await api.get<CloudConnectorRow[]>("/cloud-connectors", { params });
    return Array.isArray(res.data) ? res.data : [];
  },

  get: async (provider: string): Promise<CloudConnectorRow> => {
    const res = await api.get<CloudConnectorRow>(`/cloud-connectors/${provider}`);
    return res.data;
  },

  initiateOAuth: async (
    provider: string,
    payload: { display_name?: string; scopes?: string[]; return_url?: string }
  ): Promise<{ authorization_url: string; provider: string; state: string }> => {
    const res = await api.post<{ authorization_url: string; provider: string; state: string }>(
      `/cloud-connectors/${provider}/connect`,
      payload
    );
    return res.data;
  },

  submitCredentials: async (
    provider: string,
    payload: { display_name?: string; credentials: Record<string, any>; scopes?: string[] }
  ): Promise<WorkspaceConnectionRow> => {
    const res = await api.post<WorkspaceConnectionRow>(
      `/cloud-connectors/${provider}/credentials`,
      payload
    );
    return res.data;
  },

  listConnections: async (provider?: string): Promise<WorkspaceConnectionRow[]> => {
    const res = await api.get<WorkspaceConnectionRow[]>("/cloud-connectors/connections", {
      params: provider ? { provider } : undefined,
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  getConnection: async (connectionId: string): Promise<WorkspaceConnectionRow> => {
    const res = await api.get<WorkspaceConnectionRow>(`/cloud-connectors/connections/${connectionId}`);
    return res.data;
  },

  checkStatus: async (connectionId: string): Promise<WorkspaceConnectionRow> => {
    const res = await api.post<WorkspaceConnectionRow>(
      `/cloud-connectors/connections/${connectionId}/check-status`
    );
    return res.data;
  },

  reconnect: async (
    connectionId: string,
    payload?: { return_url?: string; credentials?: Record<string, any> }
  ): Promise<any> => {
    const res = await api.post(`/cloud-connectors/connections/${connectionId}/reconnect`, payload || {});
    return res.data;
  },

  rotate: async (
    connectionId: string,
    payload?: { new_credentials?: Record<string, any> }
  ): Promise<WorkspaceConnectionRow> => {
    const res = await api.post<WorkspaceConnectionRow>(
      `/cloud-connectors/connections/${connectionId}/rotate`,
      payload || {}
    );
    return res.data;
  },

  disconnect: async (connectionId: string): Promise<WorkspaceConnectionRow> => {
    const res = await api.post<WorkspaceConnectionRow>(
      `/cloud-connectors/connections/${connectionId}/disconnect`
    );
    return res.data;
  },

  delete: async (connectionId: string): Promise<void> => {
    await api.delete(`/cloud-connectors/connections/${connectionId}`);
  },
};


