import api, { type ApiAxiosResponse } from "@/lib/api";
import type {
  GroupedPermissions,
  Permission,
  Role,
  RoleFormData,
  TenantUser,
  UserFormData,
} from "./types";

export interface PaginationParams {
  page?: number;
  per_page?: number;
  search?: string;
  type?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export async function listRoles(params?: PaginationParams): Promise<PaginatedResult<Role>> {
  const res = (await api.get<Role[]>("/roles", { params })) as ApiAxiosResponse<Role[]>;
  return {
    data: res.data || [],
    meta: res.apiMeta as PaginatedResult<Role>["meta"],
  };
}

export async function getRole(roleId: string): Promise<Role> {
  const res = await api.get<Role>(`/roles/${roleId}`);
  return res.data;
}

export async function createRole(data: RoleFormData): Promise<Role> {
  const res = await api.post<Role>("/roles", data);
  return res.data;
}

export async function updateRole(roleId: string, data: Partial<RoleFormData>): Promise<Role> {
  const res = await api.put<Role>(`/roles/${roleId}`, data);
  return res.data;
}

export async function deleteRole(roleId: string): Promise<void> {
  await api.delete(`/roles/${roleId}`);
}

export async function listPermissions(): Promise<Permission[]> {
  const res = await api.get<Permission[]>("/permissions");
  return res.data || [];
}

export async function getGroupedPermissions(): Promise<GroupedPermissions> {
  const res = await api.get<GroupedPermissions>("/permissions/grouped");
  return res.data || {};
}

// Tenant Users
export async function listTenantUsers(params?: PaginationParams): Promise<PaginatedResult<TenantUser>> {
  const res = (await api.get<TenantUser[]>("/users", { params })) as ApiAxiosResponse<TenantUser[]>;
  return {
    data: res.data || [],
    meta: res.apiMeta as PaginatedResult<TenantUser>["meta"],
  };
}

export async function getTenantUser(userId: string): Promise<TenantUser> {
  const res = await api.get<TenantUser>(`/users/${userId}`);
  return res.data;
}

export async function createTenantUser(data: UserFormData): Promise<TenantUser> {
  const res = await api.post<TenantUser>("/users", data);
  return res.data;
}

export async function updateTenantUser(userId: string, data: Partial<UserFormData> & { is_active?: boolean }): Promise<TenantUser> {
  const res = await api.put<TenantUser>(`/users/${userId}`, data);
  return res.data;
}

export async function deleteTenantUser(userId: string): Promise<void> {
  await api.delete(`/users/${userId}`);
}
