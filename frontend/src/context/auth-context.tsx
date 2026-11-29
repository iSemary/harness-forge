"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { skipNextLoginRedirect } from "@/lib/api";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_super_admin: boolean;
  is_landlord?: boolean;
  role: string;
  tenant_slug?: string | null;
  permissions: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permission?: string | null) => boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string, tenantName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      skipNextLoginRedirect();
      const res = await api.get<AuthUser>("/auth/me", { dedupe: false });
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string, tenantName?: string) => {
      const payload: { email: string; password: string; tenant_name?: string } = {
        email,
        password,
      };
      if (tenantName) {
        payload.tenant_name = tenantName;
      }
      const res = await api.post("/auth/login", payload);
      const loginData = res.data as { is_landlord?: boolean; tenant?: { slug?: string } };
      const slug = loginData?.tenant?.slug || tenantName;
      if (typeof window !== "undefined") {
        if (loginData?.is_landlord) {
          window.localStorage.removeItem("hf_tenant_slug");
        } else if (slug) {
          window.localStorage.setItem("hf_tenant_slug", slug);
        }
      }
      await refresh();
    },
    [refresh]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
      if (typeof window !== "undefined") {
        window.location.assign("/login");
      }
    }
  }, []);

  const permSet = useMemo(() => new Set(user?.permissions ?? []), [user?.permissions]);

  const hasPermission = useCallback(
    (permission?: string | null) => {
      if (!permission) return true;
      if (user?.is_super_admin) return true;
      return permSet.has(permission) || permSet.has("*");
    },
    [permSet, user?.is_super_admin]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      hasPermission,
      refresh,
      login,
      logout,
    }),
    [user, loading, hasPermission, refresh, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
