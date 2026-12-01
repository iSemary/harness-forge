import type { ColumnDef } from "@tanstack/react-table";
import { Lock, Pencil, Shield, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { formatRoleName } from "../config";
import type { TenantUser } from "@/features/roles/types";

interface BuildUserColumnsOptions {
  canManageUsers: boolean;
  onEdit: (user: TenantUser) => void;
  onDeleteRequest: (user: TenantUser) => void;
}

/** Column definitions for the tenant users DataTable. */
export function buildUserColumns({
  canManageUsers,
  onEdit,
  onDeleteRequest,
}: BuildUserColumnsOptions): Array<ColumnDef<TenantUser>> {
  return [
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
                <span className="capitalize">{formatRoleName(r.name)}</span>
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
                  onClick={() => onEdit(user)}
                  title="Edit Member"
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => onDeleteRequest(user)}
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
  ];
}
