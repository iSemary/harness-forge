"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronRight, Clock, ExternalLink, KeyRound, RefreshCw, Unplug } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { ProviderIcon } from "./provider-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { cloudConnectorsApi, type CloudConnectorRow } from "@/lib/resources";

interface ConnectorCardProps {
  connector: CloudConnectorRow;
  onOpenCredentials: (connector: CloudConnectorRow) => void;
  onOpenManage: (connector: CloudConnectorRow) => void;
  onRefresh: () => void;
}

export function ConnectorCard({
  connector,
  onOpenCredentials,
  onOpenManage,
  onRefresh,
}: ConnectorCardProps) {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const canManage = hasPermission("connectors:manage");
  const isConnected = connector.workspace_status === "connected";
  const isExpired = connector.workspace_status === "expired";
  const isError = connector.workspace_status === "error";

  const handleConnectClick = async () => {
    setConnectError(null);
    if (connector.authentication_type === "credentials") {
      onOpenCredentials(connector);
      return;
    }

    // OAuth 2.0 flow
    setIsConnecting(true);
    try {
      const resp = await cloudConnectorsApi.initiateOAuth(connector.provider, {
        return_url: window.location.pathname,
      });
      if (resp.authorization_url) {
        window.location.assign(resp.authorization_url);
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        err.message ||
        "Could not initiate OAuth authorization.";
      setConnectError(msg);
      setIsConnecting(false);
    }
  };

  return (
    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-2xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all flex flex-col justify-between group">
      <div>
        {/* Top Header: Logo, Title, and Status Pill */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/70 flex items-center justify-center p-2 shadow-2xs group-hover:scale-105 transition-transform shrink-0">
              <ProviderIcon provider={connector.provider} size={28} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground tracking-tight flex items-center gap-2">
                <span>{connector.name}</span>
                {connector.connections_count > 1 && (
                  <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">
                    {connector.connections_count}
                  </Badge>
                )}
              </h3>
              <span className="text-[11px] font-medium text-muted-foreground capitalize">
                {connector.category.replace("_", " ")}
              </span>
            </div>
          </div>

          <div>
            {isConnected ? (
              <Badge variant="success" className="text-[10px] gap-1 px-2 py-0.5">
                <CheckCircle2 className="size-3" />
                <span>{t("cloud_connectors.connected", "Connected")}</span>
              </Badge>
            ) : isExpired ? (
              <Badge variant="warning" className="text-[10px] gap-1 px-2 py-0.5">
                <Clock className="size-3" />
                <span>{t("cloud_connectors.expired", "Expired")}</span>
              </Badge>
            ) : isError ? (
              <Badge variant="destructive" className="text-[10px] gap-1 px-2 py-0.5">
                <AlertCircle className="size-3" />
                <span>{t("cloud_connectors.error", "Error")}</span>
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[10px] gap-1 px-2 py-0.5 text-muted-foreground">
                <Unplug className="size-3" />
                <span>{t("cloud_connectors.not_connected", "Not Connected")}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* Short Description */}
        <p className="text-xs text-muted-foreground line-clamp-2 mt-3 leading-relaxed">
          {connector.description}
        </p>

        {connectError && (
          <div className="mt-2.5 p-2 rounded-md border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30 text-[11px] text-red-700 dark:text-red-300">
            {connectError}
          </div>
        )}
      </div>

      {/* Card Footer: Capabilities count & Primary Actions */}
      <div className="pt-5 mt-4 border-t border-border/60 flex items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {connector.authentication_type === "oauth2" ? (
            <span className="flex items-center gap-1 font-mono">
              <span className="size-1.5 rounded-full bg-emerald-500 inline-block" />
              <span>OAuth 2.0</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 font-mono">
              <KeyRound className="size-3 text-muted-foreground" />
              <span>API Credentials</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isConnected ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenManage(connector)}
              className="text-xs h-8 px-3 font-medium"
            >
              <span>{t("cloud_connectors.manage", "Manage")}</span>
              <ChevronRight className="size-3.5 ms-1 text-muted-foreground rtl:rotate-180" />
            </Button>
          ) : isExpired || isError ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenManage(connector)}
                className="text-xs h-8 px-2.5"
              >
                <span>{t("cloud_connectors.manage", "Manage")}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConnectClick}
                disabled={isConnecting || !canManage}
                className="text-xs h-8 px-3"
              >
                {isConnecting ? (
                  <DotmSquare4 className="size-3.5" />
                ) : (
                  <span>{t("cloud_connectors.reconnect", "Reconnect")}</span>
                )}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={handleConnectClick}
              disabled={isConnecting || !canManage}
              className="text-xs h-8 px-3.5 font-medium shadow-2xs"
            >
              {isConnecting ? (
                <>
                  <DotmSquare4 className="size-3.5 me-1.5" />
                  <span>Connecting...</span>
                </>
              ) : (
                <span>{t("cloud_connectors.connect", "Connect")}</span>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
