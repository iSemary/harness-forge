"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import api from "@/lib/api";
import { resolveMediaSrc } from "@/lib/media";
import type { TenantRow } from "@/lib/resources";

interface TenantBrandingContextType {
  tenant: TenantRow | null;
  tenantName: string;
  logoUrl: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
  applySettings: (settings: Record<string, unknown>) => void;
}

const TenantBrandingContext = createContext<TenantBrandingContextType | undefined>(undefined);

export function TenantBrandingProvider({ children }: { children: React.ReactNode }) {
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTenant = useCallback(async () => {
    try {
      const res = await api.get<TenantRow>("/tenants/current");
      if (res.data && typeof res.data === "object") {
        setTenant(res.data);
      }
    } catch {
      // Landlord host or unresolvable tenant
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTenant();
  }, [fetchTenant]);

  const applySettings = useCallback((updatedSettings: Record<string, unknown>) => {
    setTenant((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        settings: {
          ...(prev.settings ?? {}),
          ...updatedSettings,
        },
      };
    });
  }, []);

  const logoUrl = useMemo(() => {
    const rawLogo = tenant?.settings?.branding_logo;
    if (typeof rawLogo === "string" && rawLogo.trim().length > 0) {
      return resolveMediaSrc(rawLogo);
    }
    return null;
  }, [tenant?.settings?.branding_logo]);

  const tenantName = tenant?.name || "";

  return (
    <TenantBrandingContext.Provider
      value={{
        tenant,
        tenantName,
        logoUrl,
        loading,
        refresh: fetchTenant,
        applySettings,
      }}
    >
      {children}
    </TenantBrandingContext.Provider>
  );
}

export function useTenantBranding(): TenantBrandingContextType {
  const context = useContext(TenantBrandingContext);
  return (
    context ?? {
      tenant: null,
      tenantName: "",
      logoUrl: null,
      loading: false,
      refresh: async () => {},
      applySettings: () => {},
    }
  );
}
