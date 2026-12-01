"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable } from "@/components/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { useI18n } from "@/context/i18n-context";
import { usePermissions } from "@/hooks/use-permissions";
import {
  createTenantUser,
  deleteTenantUser,
  listRoles,
  listTenantUsers,
  updateTenantUser,
} from "@/features/roles/api";
import type { Role, TenantUser } from "@/features/roles/types";
import { buildUserColumns } from "./components/users-columns";
import { UserFormSheet, type UserFormValues } from "./components/user-form-sheet";
import { UsersKpiCards } from "./components/users-kpi-cards";

/**
 * Thin shell for the tenant users view. It owns only the page state
 * (users, roles, pagination, form sheet, delete dialog) and the API calls,
 * and composes the config-driven pieces in ./components/ + ./config.ts:
 * UsersKpiCards, buildUserColumns and UserFormSheet. All repeated JSX
 * (KPI cards, table cells, form fields) lives in those pieces, rendered
 * dynamically from declarative config — no per-card/per-field branches here.
 */
export function TenantUsersView() {
  const { t } = useI18n();
  const { hasPermission } = usePermissions();

  const [users, setUsers] = useState<TenantUser[]>([]);
  const [availableRoles, setAvailableRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Search
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [meta, setMeta] = useState<{
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  }>();

  // User form sheet
  const [userSheetOpen, setUserSheetOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRoleIds, setFormRoleIds] = useState<string[]>([]);
  const [formIsActive, setFormIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Delete confirm dialog
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<TenantUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManageUsers = hasPermission("users:manage");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        listTenantUsers({ page, per_page: perPage, search: search || undefined }),
        listRoles({ page: 1, per_page: 100 }),
      ]);
      setUsers(usersRes.data);
      setMeta(usersRes.meta);
      setAvailableRoles(rolesRes.data);
    } catch {
      toast.error(t("users.load_error", "Failed to load team members"));
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // KPI stats
  const stats = useMemo(() => {
    const total = users.length;
    const activeCount = users.filter((u) => u.is_active).length;
    const adminCount = users.filter((u) => u.roles.some((r) => r.name === "admin")).length;
    const rolesCount = availableRoles.length;
    return {
      total,
      activeCount,
      adminCount,
      rolesCount,
    };
  }, [users, availableRoles]);

  const openCreate = () => {
    setEditingUserId(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRoleIds(availableRoles.length > 0 ? [availableRoles[0].id] : []);
    setFormIsActive(true);
    setUserSheetOpen(true);
  };

  const openEdit = (u: TenantUser) => {
    setEditingUserId(u.id);
    setFormName(u.full_name);
    setFormEmail(u.email);
    setFormPassword("");
    setFormRoleIds(u.roles.map((r) => r.id));
    setFormIsActive(u.is_active);
    setUserSheetOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) {
      toast.error("Full name and email are required.");
      return;
    }
    if (!editingUserId && !formPassword) {
      toast.error("Password is required for new users.");
      return;
    }

    setSaving(true);
    try {
      if (editingUserId) {
        await updateTenantUser(editingUserId, {
          full_name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          password: formPassword ? formPassword : undefined,
          is_active: formIsActive,
          role_ids: formRoleIds,
        });
        toast.success("Team member updated successfully.");
      } else {
        await createTenantUser({
          full_name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          password: formPassword,
          role_ids: formRoleIds,
        });
        toast.success("Team member created successfully.");
      }
      setUserSheetOpen(false);
      loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; message?: string } } })?.response
          ?.data?.detail ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to save user.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      await deleteTenantUser(deletingUser.id);
      toast.success("Team member deactivated successfully.");
      setConfirmDeleteOpen(false);
      setDeletingUser(null);
      loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to deactivate user.";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(
    () =>
      buildUserColumns({
        canManageUsers,
        onEdit: openEdit,
        onDeleteRequest: (u) => {
          setDeletingUser(u);
          setConfirmDeleteOpen(true);
        },
      }),
    [canManageUsers]
  );

  const handleFormValuesChange = (patch: Partial<UserFormValues>) => {
    if (patch.name !== undefined) setFormName(patch.name);
    if (patch.email !== undefined) setFormEmail(patch.email);
    if (patch.password !== undefined) setFormPassword(patch.password);
    if (patch.roleIds !== undefined) setFormRoleIds(patch.roleIds);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={Users}
        title={t("users.title", "Team Members")}
        subtitle={t(
          "users.subtitle",
          "Manage workspace team members, invite collaborators, and assign RBAC roles."
        )}
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={loadData}
              disabled={loading}
              className="h-9 px-3 gap-1.5 text-xs font-medium"
            >
              <RotateCcw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {canManageUsers && (
              <Button
                type="button"
                size="action"
                onClick={openCreate}
                className="h-9 px-3 gap-1.5 text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Plus className="size-4" />
                {t("users.new_member", "New Member")}
              </Button>
            )}
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <UsersKpiCards stats={stats} />

      {/* DataTable */}
      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        serverSide
        meta={meta}
        searchable
        enableExport
        exportFileName="Workspace_Members"
        onRefresh={loadData}
      />

      {/* Member Create / Edit Sheet */}
      <UserFormSheet
        open={userSheetOpen}
        onOpenChange={setUserSheetOpen}
        editingUserId={editingUserId}
        values={{
          name: formName,
          email: formEmail,
          password: formPassword,
          roleIds: formRoleIds,
        }}
        onValuesChange={handleFormValuesChange}
        roles={availableRoles}
        saving={saving}
        onSubmit={handleSaveUser}
      />

      {/* Delete User Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Deactivate Team Member"
        description={`Are you sure you want to deactivate "${deletingUser?.full_name}" (${deletingUser?.email})? They will no longer be able to log in to this workspace.`}
        onConfirm={handleDeleteUser}
        loading={deleting}
        confirmText="Deactivate Member"
      />
    </div>
  );
}
