"use client";

import { KeyRound, RefreshCw } from "lucide-react";
import { useI18n } from "@/context/i18n-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import type { WorkspaceConnectionRow } from "@/lib/resources";

interface CredentialsSectionProps {
  conn: WorkspaceConnectionRow;
  isRotating: boolean;
  onRotateKeys: () => void;
}

export function CredentialsSection({
  conn,
  isRotating,
  onRotateKeys,
}: CredentialsSectionProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-lg border border-border/80 bg-zinc-50 dark:bg-zinc-900/60 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-primary" />
          <span className="text-xs font-semibold">Credential Storage & Encryption</span>
        </div>
        {conn.key_version && (
          <Badge variant="outline" className="text-[10px] font-mono">
            Key: {conn.key_version}
          </Badge>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Credentials for this connection are encrypted with AES-256-GCM authenticated
        encryption. You can re-encrypt credentials under the newest key version at any time.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRotateKeys}
        disabled={isRotating}
        className="text-xs h-7 gap-1"
      >
        {isRotating ? <DotmSquare4 className="size-3.5" /> : <RefreshCw className="size-3" />}
        <span>{t("cloud_connectors.rotate_keys", "Rotate Encryption Key")}</span>
      </Button>
    </div>
  );
}
