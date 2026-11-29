"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyableId } from "@/components/copyable-id";
import { DataTable } from "@/components/data-table";
import { DateTimeCell } from "@/components/date-time-cell";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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

  const columns = useMemo<Array<ColumnDef<TenantUser>>>(
    () => [
      {
        accessorKey: "id",
        header: "ID",
        meta: { label: "ID", copyable: true },
        cell: ({ row }) => (
          <CopyableId value={row.original.id.slice(0, 8)} copyValue={row.original.id} />
        ),
      },
      {
        accessorKey: "full_name",
        header: "Member",
        meta: { label: "Member" },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-xs text-foreground">{row.original.full_name}</span>
            <span className="text-[11px] text-muted-foreground">{row.original.email}</span>
          </div>
        ),
      },
      {
        accessorKey: "roles",
        header: "Assigned Roles",
        meta: { label: "Assigned Roles" },
        cell: ({ row }) => {
          const userRoles = row.original.roles || [];
          if (userRoles.length === 0) {
            return <span className="text-xs text-muted-foreground">None</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {userRoles.map((r) => (
                <Badge
                  key={r.id}
                  variant={r.name === "admin" ? "default" : "secondary"}
                  className="gap-1 text-[10px] font-normal h-5"
                >
                  {r.is_protected ? <Lock className="size-2.5" /> : <Shield className="size-2.5" />}
                  <span className="capitalize">{r.name.replace(/_/g, " ")}</span>
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        accessorKey: "permissions",
        header: "Permissions",
        meta: { label: "Permissions" },
        cell: ({ row }) => {
          const count = row.original.permissions?.length ?? 0;
          return (
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {count} grants
            </span>
          );
        },
      },
      {
        accessorKey: "is_active",
        header: "Status",
        meta: { label: "Status" },
        cell: ({ row }) => {
          const active = row.original.is_active;
          return (
            <Badge
              variant={active ? "outline" : "secondary"}
              className={`text-[10px] h-5 ${active ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400" : ""}`}
            >
              {active ? "Active" : "Inactive"}
            </Badge>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: "Joined",
        meta: { label: "Joined" },
        cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              {canManageUsers && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => openEdit(user)}
                    title="Edit Member"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      setDeletingUser(user);
                      setConfirmDeleteOpen(true);
                    }}
                    title="Deactivate Member"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [canManageUsers]
  );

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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total Members */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Team Members</span>
              <Users className="size-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.total}
              </span>
              <span className="text-xs text-muted-foreground">users</span>
            </div>
            <SegmentedProgress value={stats.total} max={Math.max(stats.total, 10)} colorClass="bg-zinc-900 dark:bg-zinc-100" />
          </CardContent>
        </Card>

        {/* Card 2: Active Members */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Active Members</span>
              <UserCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.activeCount}
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {stats.total > 0 ? `${Math.round((stats.activeCount / stats.total) * 100)}% active` : "—"}
              </span>
            </div>
            <SegmentedProgress value={stats.activeCount} max={Math.max(stats.total, 1)} colorClass="bg-emerald-500" />
          </CardContent>
        </Card>

        {/* Card 3: Workspace Administrators */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Workspace Admins</span>
              <Shield className="size-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.adminCount}
              </span>
              <span className="text-xs text-muted-foreground">full access</span>
            </div>
            <SegmentedProgress value={stats.adminCount} max={Math.max(stats.total, 1)} colorClass="bg-blue-500" />
          </CardContent>
        </Card>

        {/* Card 4: Roles Available */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Roles Available</span>
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.rolesCount}
              </span>
              <span className="text-xs text-muted-foreground">assignable</span>
            </div>
            <SegmentedProgress value={stats.rolesCount} max={Math.max(stats.rolesCount, 5)} colorClass="bg-emerald-500" />
          </CardContent>
        </Card>
      </div>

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
      <Sheet open={userSheetOpen} onOpenChange={setUserSheetOpen}>
        <SheetContent widthPreset="md" className="flex flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="px-6 py-4 border-b border-border/80">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                <UserPlus className="size-4 text-foreground" />
              </div>
              <div>
                <SheetTitle className="text-sm font-semibold text-foreground">
                  {editingUserId ? "Edit Team Member" : "New Team Member"}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                  {editingUserId
                    ? "Update team member details and assigned workspace roles."
                    : "Add a new team member and grant their initial RBAC roles."}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <form onSubmit={handleSaveUser} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="user-fullname" className="text-xs font-medium text-foreground">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="user-fullname"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  disabled={saving}
                  placeholder="e.g. Abdelrahman Mostafa"
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-email" className="text-xs font-medium text-foreground">
                  Email Address <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="user-email"
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  disabled={saving}
                  placeholder="name@company.com"
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-password" className="text-xs font-medium text-foreground">
                  {editingUserId ? "New Password (leave empty to keep current)" : "Password"}
                  {!editingUserId && <span className="text-destructive"> *</span>}
                </Label>
                <Input
                  id="user-password"
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  disabled={saving}
                  placeholder="Minimum 8 characters"
                  className="h-9 text-xs"
                  required={!editingUserId}
                  minLength={8}
                />
              </div>

              {/* Roles Selection */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <Label className="text-xs font-medium text-foreground">
                  Assigned Roles <span className="text-destructive">*</span>
                </Label>
                <div className="space-y-2">
                  {availableRoles.map((role) => {
                    const isChecked = formRoleIds.includes(role.id);
                    return (
                      <label
                        key={role.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-border/80 bg-card hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Checkbox
                            checked={isChecked}
                            disabled={saving}
                            onCheckedChange={() => {
                              setFormRoleIds((prev) =>
                                isChecked ? prev.filter((id) => id !== role.id) : [...prev, role.id]
                              );
                            }}
                          />
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-foreground capitalize">
                              {role.name.replace(/_/g, " ")}
                            </span>
                            {role.description && (
                              <span className="text-[10px] text-muted-foreground line-clamp-1">
                                {role.description}
                              </span>
                            )}
                          </div>
                        </div>
                        {role.is_protected ? (
                          <Badge variant="secondary" className="gap-1 text-[10px] h-5 font-normal">
                            <Lock className="size-2.5" />
                            System
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] h-5 font-normal">
                            Custom
                          </Badge>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <SheetFooter className="px-6 py-3 border-t border-border/80 bg-zinc-50/40 dark:bg-zinc-900/40 flex items-center justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setUserSheetOpen(false)}
                disabled={saving}
                className="h-8 text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving || formRoleIds.length === 0}
                className="h-8 text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {saving && <DotmSquare4 size={14} className="mr-1.5" />}
                {editingUserId ? "Save Changes" : "Create Member"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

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
