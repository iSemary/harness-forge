"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, User } from "lucide-react";

export function Navbar({ tenantSlug }: { tenantSlug?: string }) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-medium text-slate-500">Workspace:</h2>
        <Badge variant="success" className="font-mono text-xs">
          {tenantSlug ? `${tenantSlug}.harness-forge.test` : "harness-forge.test"}
        </Badge>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Tenant Scoped</span>
        </div>
        <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
          <User className="h-4 w-4" />
        </div>
      </div>
    </header>
  );
}
