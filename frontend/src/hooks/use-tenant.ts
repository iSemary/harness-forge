"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

export interface TenantData {
  id: string;
  name: string;
  slug: string;
  plan: string;
  is_active: boolean;
  settings: Record<string, any>;
}

export function useTenant() {
  const [tenant, setTenant] = useState<TenantData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadTenant() {
      try {
        const data = await apiClient<TenantData>("tenants/current");
        if (mounted) {
          setTenant(data);
          setError(null);
        }
      } catch (err: any) {
        if (mounted) {
          setError(err.message || "Failed to load current tenant");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadTenant();

    return () => {
      mounted = false;
    };
  }, []);

  return { tenant, loading, error };
}
