import React from "react";
import { headers } from "next/headers";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export default async function DashboardPage() {
  const headerList = await headers();
  const tenantSlug = headerList.get("x-tenant-slug") || "demo";

  return <DashboardView tenantSlug={tenantSlug} />;
}
