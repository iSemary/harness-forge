import type { ReactNode } from "react";
import { CheckCircle2, Shield, UserCheck, Users, type LucideIcon } from "lucide-react";

/** Aggregated counts shown on the users page KPI cards. */
export interface UserStats {
  total: number;
  activeCount: number;
  adminCount: number;
  rolesCount: number;
}

export interface KpiCardDef {
  id: string;
  label: string;
  icon: LucideIcon;
  iconClassName: string;
  value: (stats: UserStats) => number;
  suffix: (stats: UserStats) => ReactNode;
  suffixClassName?: string;
  progress: (stats: UserStats) => { value: number; max: number; colorClass: string };
}

/**
 * Declarative KPI card definitions for the users page. Rendered dynamically
 * by UsersKpiCards — one card renderer, no per-card JSX.
 */
export const USER_KPI_CARDS: KpiCardDef[] = [
  {
    id: "total",
    label: "Total Team Members",
    icon: Users,
    iconClassName: "size-4 text-muted-foreground",
    value: (s) => s.total,
    suffix: () => "users",
    progress: (s) => ({
      value: s.total,
      max: Math.max(s.total, 10),
      colorClass: "bg-zinc-900 dark:bg-zinc-100",
    }),
  },
  {
    id: "active",
    label: "Active Members",
    icon: UserCheck,
    iconClassName: "size-4 text-emerald-600 dark:text-emerald-400",
    value: (s) => s.activeCount,
    suffix: (s) =>
      s.total > 0 ? `${Math.round((s.activeCount / s.total) * 100)}% active` : "—",
    suffixClassName: "font-mono",
    progress: (s) => ({
      value: s.activeCount,
      max: Math.max(s.total, 1),
      colorClass: "bg-emerald-500",
    }),
  },
  {
    id: "admins",
    label: "Workspace Admins",
    icon: Shield,
    iconClassName: "size-4 text-muted-foreground",
    value: (s) => s.adminCount,
    suffix: () => "full access",
    progress: (s) => ({
      value: s.adminCount,
      max: Math.max(s.total, 1),
      colorClass: "bg-blue-500",
    }),
  },
  {
    id: "roles",
    label: "Roles Available",
    icon: CheckCircle2,
    iconClassName: "size-4 text-emerald-600 dark:text-emerald-400",
    value: (s) => s.rolesCount,
    suffix: () => "assignable",
    progress: (s) => ({
      value: s.rolesCount,
      max: Math.max(s.rolesCount, 5),
      colorClass: "bg-emerald-500",
    }),
  },
];

export type UserFormFieldId = "full_name" | "email" | "password";

export interface UserFormFieldDef {
  id: UserFormFieldId;
  inputId: string;
  label: (editing: boolean) => string;
  required: (editing: boolean) => boolean;
  type: "text" | "email" | "password";
  placeholder: string;
  minLength?: number;
}

/**
 * Declarative create/edit form fields. Rendered dynamically by
 * UserFormSheet — one field renderer, no per-field JSX. The password field
 * is required only when creating; when editing it is optional and keeps
 * the current password when left empty.
 */
export const USER_FORM_FIELDS: UserFormFieldDef[] = [
  {
    id: "full_name",
    inputId: "user-fullname",
    label: () => "Full Name",
    required: () => true,
    type: "text",
    placeholder: "e.g. Abdelrahman Mostafa",
  },
  {
    id: "email",
    inputId: "user-email",
    label: () => "Email Address",
    required: () => true,
    type: "email",
    placeholder: "name@company.com",
  },
  {
    id: "password",
    inputId: "user-password",
    label: (editing) =>
      editing ? "New Password (leave empty to keep current)" : "Password",
    required: (editing) => !editing,
    type: "password",
    placeholder: "Minimum 8 characters",
    minLength: 8,
  },
];

/** Display name for a role: underscores become spaces, e.g. `super_admin` → `super admin`. */
export function formatRoleName(name: string): string {
  return name.replace(/_/g, " ");
}
