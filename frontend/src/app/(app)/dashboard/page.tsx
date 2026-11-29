import React from "react";
import { headers } from "next/headers";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { LandlordOverview } from "@/components/dashboard/landlord-overview";

export default async function DashboardPage() {
  const headerList = await headers();
  const portalMode = headerList.get("x-portal-mode");
  const host = headerList.get("host") || "";
  const isLandlord = portalMode === "landlord" || host.startsWith("landlord.");

  if (isLandlord) {
    return <LandlordOverview />;
  }

  const tenantSlug = headerList.get("x-tenant-slug") || "demo";
  return <DashboardView tenantSlug={tenantSlug} />;
}
