import React from "react";
import { headers } from "next/headers";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const headerList = await headers();
  const tenantSlug = headerList.get("x-tenant-slug") || "demo";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 capitalize">
              {tenantSlug} Workspace
            </h1>
            <Badge variant="success">Tenant Online</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Multi-tenant agent orchestration template
          </p>
        </div>
      </div>

      {/* Clean Template Placeholder */}
      <Card className="p-8 text-center border-dashed border-2 border-slate-200">
        <CardTitle className="text-lg font-semibold text-slate-800">
          Workspace Dashboard Template
        </CardTitle>
        <CardContent className="p-0 mt-2 text-sm text-slate-500 max-w-md mx-auto">
          Welcome to your tenant workspace. Use the modular codebase structure to implement your custom agent features, workflows, and integrations.
        </CardContent>
      </Card>
    </div>
  );
}
