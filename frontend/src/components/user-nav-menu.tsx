"use client";

import Link from "next/link";
import { ChevronsUpDown, LogOut, Settings, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/context/i18n-context";

export function UserNavMenu({
  displayName,
  email,
  role,
  isLandlord,
  onLogout,
  variant = "header",
}: {
  displayName?: string | null;
  email?: string | null;
  role?: string | null;
  isLandlord?: boolean;
  onLogout: () => void;
  variant?: "header" | "sidebar";
}) {
  const { t } = useI18n();
  const name = displayName?.trim() || "Admin User";
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const roleLabel = role ? t("common.role_" + role, role.replace("_", " ")) : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          variant === "sidebar" ? (
            <Button
              type="button"
              variant="ghost"
              className="h-10 w-full justify-start gap-2 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
            />
          ) : (
            <Button type="button" variant="ghost" className="h-9 gap-2 px-2" />
          )
        }
      >
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
          {initials}
        </div>
        {variant === "sidebar" ? (
          <div className="flex min-w-0 flex-1 items-center justify-between gap-1 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-start">
              <p className="truncate text-xs font-medium text-foreground">{name}</p>
              {roleLabel && (
                <p className="truncate text-[10px] text-muted-foreground capitalize">
                  {roleLabel}
                </p>
              )}
            </div>
            <ChevronsUpDown className="size-3.5 text-muted-foreground shrink-0" />
          </div>
        ) : (
          <span className="hidden sm:inline truncate max-w-28 text-xs font-medium">{name}</span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium text-foreground">{name}</span>
            {roleLabel && (
              <Badge variant="secondary" className="h-auto px-1.5 py-0 text-[10px] capitalize">
                {roleLabel}
              </Badge>
            )}
          </div>
          {email && <p className="truncate text-xs font-normal text-muted-foreground">{email}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {!isLandlord && (
          <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
            <Settings />
            {t("nav.settings", "Workspace Settings")}
          </DropdownMenuItem>
        )}
        {isLandlord && (
          <DropdownMenuItem render={<Link href="/dashboard/tenants" />}>
            <Shield />
            {t("nav.tenants", "Tenants Fleet")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onLogout}>
          <LogOut />
          {t("nav.logout", "Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
