"use client";

import { useCallback, useMemo } from "react";
import { useAuth } from "@/context/auth-context";

export function usePermissions() {
  const { user } = useAuth();

  const permissions = useMemo(
    () => new Set<string>(user?.permissions ?? []),
    [user?.permissions]
  );

  const hasPermission = useCallback(
    (...required: Array<string | null | undefined>) => {
      const normalized = required.filter((value): value is string => Boolean(value));
      if (normalized.length === 0) return true;
      if (user?.is_super_admin || permissions.has("*")) return true;
      return normalized.some((permission) => permissions.has(permission));
    },
    [permissions, user?.is_super_admin]
  );

  const hasAllPermissions = useCallback(
    (...required: Array<string | null | undefined>) => {
      const normalized = required.filter((value): value is string => Boolean(value));
      if (normalized.length === 0) return true;
      if (user?.is_super_admin || permissions.has("*")) return true;
      return normalized.every((permission) => permissions.has(permission));
    },
    [permissions, user?.is_super_admin]
  );

  return {
    permissions,
    hasPermission,
    hasAllPermissions,
  };
}
