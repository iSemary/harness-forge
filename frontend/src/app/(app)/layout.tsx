import React from "react";
import { headers } from "next/headers";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DashboardThemeDefault } from "@/components/dashboard/dashboard-theme-default";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const tenantSlug = headerList.get("x-tenant-slug") || "demo";

  return (
    <>
      <DashboardThemeDefault />
      <DashboardShell tenantSlug={tenantSlug}>{children}</DashboardShell>
    </>
  );
}
