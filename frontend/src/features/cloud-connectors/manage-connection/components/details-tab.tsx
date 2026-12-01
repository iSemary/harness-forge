"use client";

import { useI18n } from "@/context/i18n-context";
import { Badge } from "@/components/ui/badge";
import type { WorkspaceConnectionRow } from "@/lib/resources";
import type { DangerActionId } from "../config";
import { CredentialsSection } from "./credentials-section";
import { DangerZone } from "./danger-zone";
import { StatusOverview } from "./status-overview";

interface DetailsTabProps {
  conn: WorkspaceConnectionRow;
  isCheckingStatus: boolean;
  isRotating: boolean;
  onCheckStatus: () => void;
  onReconnect: (conn: WorkspaceConnectionRow) => void;
  onRotateKeys: () => void;
  onDangerAction: (id: DangerActionId) => void;
}

export function DetailsTab({
  conn,
  isCheckingStatus,
  isRotating,
  onCheckStatus,
  onReconnect,
  onRotateKeys,
  onDangerAction,
}: DetailsTabProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-5">
      {/* Status & Overview Banner */}
      <StatusOverview
        conn={conn}
        isCheckingStatus={isCheckingStatus}
        onCheckStatus={onCheckStatus}
        onReconnect={onReconnect}
      />

      {/* Metadata Card */}
      {conn.metadata && Object.keys(conn.metadata).length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Integration Metadata
          </h4>
          <div className="rounded-lg border border-border bg-card p-3 space-y-1.5 text-xs">
            {Object.entries(conn.metadata).map(([key, val]) => (
              <div key={key} className="flex items-center justify-between py-0.5">
                <span className="text-muted-foreground capitalize font-mono text-[11px]">
                  {key.replace(/_/g, " ")}:
                </span>
                <span className="font-mono text-[11px] font-medium truncate max-w-[280px]">
                  {typeof val === "object" ? JSON.stringify(val) : String(val)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Granted Scopes */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("cloud_connectors.granted_scopes", "Granted Scopes / Permissions")}
        </h4>
        {conn.scopes && conn.scopes.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {conn.scopes.map((scope) => (
              <Badge
                key={scope}
                variant="secondary"
                className="font-mono text-[10px] px-2 py-0.5"
              >
                {scope}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No specific scopes defined.</p>
        )}
      </div>

      {/* Security & Key Rotation Card */}
      <CredentialsSection conn={conn} isRotating={isRotating} onRotateKeys={onRotateKeys} />

      {/* Danger Zone */}
      <DangerZone onAction={onDangerAction} />
    </div>
  );
}
