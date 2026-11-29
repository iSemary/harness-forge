"use client";

import React from "react";
import { Users, ShieldAlert, Shield } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { listLandlordUsers, type LandlordUserRow } from "@/lib/resources";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { getLandlordUrl, isLandlordHost } from "@/lib/tenant";

function UserStatusBadge({ isActive }: { isActive: boolean }) {
  const { t } = useI18n();
  return (
    <Badge
      variant={isActive ? "success" : "secondary"}
      size="sm"
      className="text-[10px] h-5"
    >
      {t(isActive ? "common.active" : "common.inactive", isActive ? "Active" : "Inactive")}
    </Badge>
  );
}

const config: SimpleCRUDConfig<LandlordUserRow> = {
  title: "Platform Users",
  subtitle: "Directory of users across all tenant organizations and platform administrators",
  icon: Users,
  createLabel: "",
  enableCreate: false,
  persistenceKey: "landlord_platform_users",
  auditableType: "User",
  serverSide: true,
  listFn: listLandlordUsers,
  fields: [],
  filters: [
    {
      key: "is_active",
      label: "Status",
      options: [
        { value: "true", label: "Active" },
        { value: "false", label: "Suspended" },
      ],
    },
    { key: "date_from", label: "Date from", valueType: "date" },
    { key: "date_to", label: "Date to", valueType: "date" },
  ],
  columns: [
    {
      accessorKey: "uuid",
      header: "ID",
      meta: { label: "ID", copyable: true },
      cell: ({ row }) => <CopyableId value={row.original.uuid.slice(0, 8)} copyValue={row.original.uuid} />,
    },
    {
      accessorKey: "full_name",
      header: "User",
      meta: { label: "User" },
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground">{row.original.full_name}</span>
          <span className="text-xs text-muted-foreground">{row.original.email}</span>
        </div>
      ),
    },
    {
      accessorKey: "is_super_admin",
      header: "Platform Role",
      meta: { label: "Platform Role" },
      cell: ({ row }) =>
        row.original.is_super_admin ? (
          <Badge variant="default" className="gap-1 text-xs">
            <Shield className="size-3" />
            Super Admin
          </Badge>
        ) : (
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Tenant Member
          </Badge>
        ),
    },
    {
      accessorKey: "memberships",
      header: "Tenant Workspaces",
      meta: { label: "Tenant Workspaces" },
      cell: ({ row }) => {
        const ms = row.original.memberships || [];
        if (ms.length === 0) {
          return <span className="text-xs text-muted-foreground">None</span>;
        }
        return (
          <div className="flex flex-wrap gap-1 max-w-xs">
            {ms.map((m) => (
              <Badge key={m.tenant_id} variant="secondary" className="text-[10px] h-5">
                @{m.tenant_slug} ({m.role.replace("_", " ")})
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      accessorKey: "is_active",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => <UserStatusBadge isActive={row.original.is_active} />,
    },
    {
      accessorKey: "created_at",
      header: "Joined",
      meta: { label: "Joined" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<LandlordUserRow>>,
};

import { TenantUsersView } from "@/features/users/tenant-users-view";

export default function PlatformUsersPage() {
  const { user } = useAuth();
  const isLandlord =
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host));

  if (!isLandlord) {
    return <TenantUsersView />;
  }

  return <SimpleCRUDPage config={config} />;
}
