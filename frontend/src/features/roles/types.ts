export interface Permission {
  id: string;
  uuid?: string;
  name: string;
  guard_name?: string;
  module: string;
  group?: string;
  display_name?: string;
  description?: string;
  created_at?: string;
}

export interface Role {
  id: string;
  uuid?: string;
  name: string;
  guard_name: string;
  description?: string | null;
  is_protected: boolean;
  permissions_count: number;
  users_count: number;
  permissions: Permission[];
  created_at?: string;
  updated_at?: string;
}

export type GroupedPermissions = Record<string, Record<string, Permission[]>>;

export interface TenantUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  roles: Role[];
  permissions: string[];
  created_at?: string;
  updated_at?: string;
}

export interface RoleFormData {
  name: string;
  description?: string;
  permissions: string[];
}

export interface UserFormData {
  email: string;
  full_name: string;
  password?: string;
  role_ids: string[];
}
