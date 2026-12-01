"use client";

import { Badge } from "@/components/ui/badge";
import type {
  CloudConnectorRow,
  WorkspaceConnectionRow,
} from "@/lib/resources";
import { CAPABILITY_RISK_BADGE_VARIANT } from "../config";

interface CapabilitiesTabProps {
  connector: CloudConnectorRow;
  conn: WorkspaceConnectionRow;
}

export function CapabilitiesTab({ connector, conn }: CapabilitiesTabProps) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Authorized agent capabilities available through this connector. AI Agents configured
        in HarnessForge can invoke these tools server-side without exposing raw credentials.
      </p>
      <div className="space-y-2.5">
        {connector.capabilities.map((cap) => {
          const hasRequiredScopes =
            cap.required_scopes.length === 0 ||
            cap.required_scopes.every((s) => (conn.scopes || []).includes(s));

          return (
            <div
              key={cap.name}
              className="rounded-lg border border-border bg-card p-3.5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">{cap.title}</span>
                  <Badge
                    variant={CAPABILITY_RISK_BADGE_VARIANT[cap.risk_level]}
                    className="text-[9px] uppercase px-1.5 py-0"
                  >
                    {cap.risk_level}
                  </Badge>
                  {cap.requires_approval && (
                    <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700 dark:text-amber-300">
                      Requires Approval
                    </Badge>
                  )}
                </div>
                <Badge
                  variant={hasRequiredScopes ? "success" : "secondary"}
                  className="text-[10px]"
                >
                  {hasRequiredScopes ? "Scope Granted" : "Scope Missing"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{cap.description}</p>
              <div className="flex items-center gap-1.5 pt-1">
                <span className="text-[11px] text-muted-foreground font-mono">
                  {cap.name}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
