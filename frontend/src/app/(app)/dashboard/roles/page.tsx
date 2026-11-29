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
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyableId } from "@/components/copyable-id";
import { DataTable } from "@/components/data-table";
import { DateTimeCell } from "@/components/date-time-cell";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TableFilters, TableFiltersPanel, TableFiltersTrigger } from "@/components/ui/table-filters";
import { useI18n } from "@/context/i18n-context";
import { usePermissions } from "@/hooks/use-permissions";
import { deleteRole, getRole, listPermissions, listRoles } from "@/features/roles/api";
import { RoleFormSheet } from "@/features/roles/role-form-sheet";
import type { Permission, Role } from "@/features/roles/types";

export default function RolesPage() {
  const { t } = useI18n();
  const { hasPermission } = usePermissions();

  const [roles, setRoles] = useState<Role[]>([]);
  const [totalPermissionsCount, setTotalPermissionsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Table filters & pagination state
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [meta, setMeta] = useState<{
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  }>();

  // Form sheet state
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  // Drilldown permission inspection sheet state
  const [inspectionRole, setInspectionRole] = useState<Role | null>(null);
  const [inspectionLoading, setInspectionLoading] = useState(false);
  const [inspectedPermissions, setInspectedPermissions] = useState<Permission[]>([]);

  // Deletion confirm dialog state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingRole, setDeletingRole] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManageRoles = hasPermission("roles:manage");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        listRoles({
          page,
          per_page: perPage,
          search: search || undefined,
          type: typeFilter !== "all" ? typeFilter : undefined,
        }),
        listPermissions(),
      ]);
      setRoles(rolesRes.data);
      setMeta(rolesRes.meta);
      setTotalPermissionsCount(permsRes.length);
    } catch {
      toast.error(t("roles.load_error", "Failed to load roles"));
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, typeFilter, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // KPI calculations
  const stats = useMemo(() => {
    const total = roles.length;
    const protectedCount = roles.filter((r) => r.is_protected).length;
    const customCount = total - protectedCount;
    const totalUsersAssigned = roles.reduce((acc, r) => acc + (r.users_count || 0), 0);
    return {
      total,
      protectedCount,
      customCount,
      totalUsersAssigned,
    };
  }, [roles]);

  const handleOpenPermissions = async (role: Role) => {
    setInspectionRole(role);
    setInspectionLoading(true);
    try {
      const detailed = await getRole(role.id);
      setInspectedPermissions(detailed.permissions || []);
    } catch {
      toast.error("Failed to load permissions details");
    } finally {
      setInspectionLoading(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!deletingRole) return;
    if (deletingRole.is_protected) {
      toast.error("Protected system roles cannot be deleted.");
      return;
    }
    setDeleting(true);
    try {
      await deleteRole(deletingRole.id);
      toast.success(t("roles.delete_success", "Role deleted successfully"));
      setConfirmDeleteOpen(false);
      setDeletingRole(null);
      loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to delete role";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo<Array<ColumnDef<Role>>>(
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
        accessorKey: "name",
        header: "Role",
        meta: { label: "Role" },
        cell: ({ row }) => {
          const role = row.original;
          return (
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-foreground">
                <Shield className="size-3.5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-medium text-xs text-foreground capitalize truncate">
                  {role.name.replace(/_/g, " ")}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono truncate">
                  guard: {role.guard_name || "web"}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "description",
        header: "Description",
        meta: { label: "Description" },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground line-clamp-1 max-w-sm">
            {row.original.description || "—"}
          </span>
        ),
      },
      {
        accessorKey: "is_protected",
        header: "Type",
        meta: { label: "Type" },
        cell: ({ row }) => {
          const isProt = row.original.is_protected;
          return isProt ? (
            <Badge variant="secondary" className="gap-1 text-[11px] font-normal h-5.5">
              <Lock className="size-3" />
              Protected
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1 text-[11px] font-normal h-5.5">
              <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
              Custom
            </Badge>
          );
        },
      },
      {
        accessorKey: "permissions_count",
        header: "Permissions",
        meta: { label: "Permissions" },
        cell: ({ row }) => {
          const role = row.original;
          const count = role.permissions_count ?? role.permissions?.length ?? 0;
          return (
            <button
              type="button"
              onClick={() => handleOpenPermissions(role)}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/80 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-mono tabular-nums transition-colors"
            >
              <span>{count}</span>
              <span className="text-[10px] text-muted-foreground">grants</span>
            </button>
          );
        },
      },
      {
        accessorKey: "users_count",
        header: "Members",
        meta: { label: "Members" },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-foreground">
            {row.original.users_count ?? 0}
          </span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Created",
        meta: { label: "Created" },
        cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const role = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              {canManageRoles && !role.is_protected ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setEditingRoleId(role.id);
                      setFormSheetOpen(true);
                    }}
                    title="Edit Role"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      setDeletingRole(role);
                      setConfirmDeleteOpen(true);
                    }}
                    title="Delete Role"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </>
              ) : (
                <Lock className="size-3.5 text-muted-foreground/40 mx-2" />
              )}
            </div>
          );
        },
      },
    ],
    [canManageRoles]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={Shield}
        title={t("roles.title", "Roles & Permissions")}
        subtitle={t(
          "roles.subtitle",
          "Manage workspace roles, define custom roles, and configure granular module permissions."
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
            {canManageRoles && (
              <Button
                type="button"
                size="action"
                onClick={() => {
                  setEditingRoleId(null);
                  setFormSheetOpen(true);
                }}
                className="h-9 px-3 gap-1.5 text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Plus className="size-4" />
                {t("roles.new_role", "New Role")}
              </Button>
            )}
          </div>
        }
      />

      {/* Signature 4 KPI Cards with Segmented Micro-Bar Pills */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total Roles */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Workspace Roles</span>
              <Shield className="size-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.total}
              </span>
              <span className="text-xs text-muted-foreground">configured</span>
            </div>
            <SegmentedProgress value={stats.total} max={Math.max(stats.total, 10)} colorClass="bg-zinc-900 dark:bg-zinc-100" />
          </CardContent>
        </Card>

        {/* Card 2: Custom Roles */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Custom Roles</span>
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.customCount}
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {stats.total > 0 ? `${Math.round((stats.customCount / stats.total) * 100)}% of total` : "—"}
              </span>
            </div>
            <SegmentedProgress value={stats.customCount} max={Math.max(stats.total, 1)} colorClass="bg-emerald-500" />
          </CardContent>
        </Card>

        {/* Card 3: Protected System Roles */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">System Protected Roles</span>
              <Lock className="size-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {stats.protectedCount}
              </span>
              <span className="text-xs text-muted-foreground">immutable</span>
            </div>
            <SegmentedProgress value={stats.protectedCount} max={Math.max(stats.protectedCount, 4)} colorClass="bg-blue-500" />
          </CardContent>
        </Card>

        {/* Card 4: Granular Permissions Catalog */}
        <Card className="border border-border/80 bg-card shadow-2xs">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Permissions Catalog</span>
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                {totalPermissionsCount}
              </span>
              <span className="text-xs text-muted-foreground">canonical grants</span>
            </div>
            <SegmentedProgress value={totalPermissionsCount} max={Math.max(totalPermissionsCount, 25)} colorClass="bg-emerald-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar & Data Table */}
      <TableFilters activeCount={typeFilter !== "all" ? 1 : 0}>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <TableFiltersTrigger />
            {typeFilter !== "all" && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="gap-1.5 pl-2.5 pr-1.5 py-1 text-xs">
                  <span>
                    Type: {typeFilter === "protected" ? "Protected" : "Custom"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter("all");
                      setPage(1);
                    }}
                    className="rounded-full p-0.5 hover:bg-muted"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setTypeFilter("all");
                    setPage(1);
                  }}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear Filters
                </Button>
              </div>
            )}
          </div>

          <TableFiltersPanel>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="role-type-filter" className="text-xs font-medium">
                  Role Type
                </Label>
                <Select
                  value={typeFilter}
                  onValueChange={(val) => {
                    setTypeFilter(val || "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger id="role-type-filter" className="h-9 w-full text-xs">
                    <SelectValue placeholder="All role types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All role types</SelectItem>
                    <SelectItem value="custom">Custom roles only</SelectItem>
                    <SelectItem value="protected">Protected system roles only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TableFiltersPanel>

          {/* DataTable */}
          <DataTable
            columns={columns}
            data={roles}
            loading={loading}
            serverSide
            meta={meta}
            searchable
            enableExport
            exportFileName="Workspace_Roles"
            onRefresh={loadData}
          />
        </div>
      </TableFilters>

      {/* Role Create / Edit Slide-over Form Sheet */}
      <RoleFormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        roleId={editingRoleId}
        onSuccess={loadData}
      />

      {/* Role Permissions Drilldown Sheet */}
      <Sheet
        open={Boolean(inspectionRole)}
        onOpenChange={(open) => !open && setInspectionRole(null)}
      >
        <SheetContent widthPreset="md" className="flex flex-col gap-0 p-0 sm:max-w-xl">
          <SheetHeader className="px-6 py-4 border-b border-border/80">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                <Shield className="size-4" />
              </div>
              <div>
                <SheetTitle className="text-sm font-semibold capitalize text-foreground">
                  {inspectionRole?.name.replace(/_/g, " ")} — Assigned Permissions
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                  Review the granular permissions granted to this role.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {inspectionLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
                <DotmSquare4 size={28} />
                <span className="text-xs">Loading permissions...</span>
              </div>
            ) : inspectedPermissions.length === 0 ? (
              <div className="text-center py-12 text-xs text-muted-foreground border border-dashed rounded-lg">
                No permissions assigned to this role yet.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  {inspectedPermissions.length} Active Grants
                </div>
                {inspectedPermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border/70 bg-card shadow-2xs"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium text-foreground truncate">
                        {perm.display_name || perm.name}
                      </span>
                      {perm.description && (
                        <span className="text-[10px] text-muted-foreground line-clamp-1">
                          {perm.description}
                        </span>
                      )}
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px] uppercase shrink-0">
                      {perm.name}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete Custom Role"
        description={`Are you sure you want to delete the role "${deletingRole?.name}"? Any users assigned to this role will lose its permissions immediately.`}
        onConfirm={handleDeleteRole}
        loading={deleting}
        confirmText="Delete Role"
      />
    </div>
  );
}
