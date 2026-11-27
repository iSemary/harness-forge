import React from "react";
import { headers } from "next/headers";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/layout/navbar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const tenantSlug = headerList.get("x-tenant-slug") || "demo";

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      <Sidebar tenantSlug={tenantSlug} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar tenantSlug={tenantSlug} />
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}
