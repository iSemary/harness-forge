"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  Unplug,
} from "lucide-react";
import { useI18n } from "@/context/i18n-context";
import { ProviderIcon } from "./provider-icons";
import { ActivityLogTimeline } from "@/components/activity-log-button";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cloudConnectorsApi,
  type CloudConnectorRow,
  type WorkspaceConnectionRow,
} from "@/lib/resources";

interface ManageConnectionSheetProps {
  connector: CloudConnectorRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefresh: () => void;
  onAddNew: () => void;
  onReconnect: (conn: WorkspaceConnectionRow) => void;
}

export function ManageConnectionSheet({
  connector,
  open,
  onOpenChange,
  onRefresh,
  onAddNew,
  onReconnect,
}: ManageConnectionSheetProps) {
  const { t } = useI18n();
  const [selectedConnId, setSelectedConnId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"details" | "capabilities" | "audit">("details");
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  if (!connector) return null;

  const connections = connector.connections || [];
  const activeConn =
    connections.find((c) => c.id === selectedConnId) || connections[0] || null;

  const handleCheckStatus = async () => {
    if (!activeConn) return;
    setIsCheckingStatus(true);
    setActionMessage(null);
    try {
      const updated = await cloudConnectorsApi.checkStatus(activeConn.id);
      setActionMessage({
        type: "success",
        text: `Status verified: ${updated.status}.`,
      });
      onRefresh();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || err.message || "Failed to check status.",
      });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleRotateKeys = async () => {
    if (!activeConn) return;
    setIsRotating(true);
    setActionMessage(null);
    try {
      await cloudConnectorsApi.rotate(activeConn.id);
      setActionMessage({
        type: "success",
        text: "Credentials successfully re-encrypted with active primary key.",
      });
      onRefresh();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || err.message || "Failed to rotate keys.",
      });
    } finally {
      setIsRotating(false);
    }
  };

  const handleDisconnect = async () => {
    if (!activeConn) return;
    setIsDisconnecting(true);
    try {
      await cloudConnectorsApi.disconnect(activeConn.id);
      setConfirmDisconnectOpen(false);
      onRefresh();
      setActionMessage({
        type: "success",
        text: "Integration disconnected and stored credentials removed.",
      });
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || err.message || "Disconnect failed.",
      });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleDelete = async () => {
    if (!activeConn) return;
    setIsDeleting(true);
    try {
      await cloudConnectorsApi.delete(activeConn.id);
      setConfirmDeleteOpen(false);
      onRefresh();
      onOpenChange(false);
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || err.message || "Delete failed.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl flex flex-col p-0 overflow-hidden"
        >
          <SheetHeader className="p-6 border-b border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-10 rounded-lg border border-border bg-white dark:bg-zinc-800 flex items-center justify-center p-1.5 shadow-2xs shrink-0">
                  <ProviderIcon provider={connector.provider} size={28} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <SheetTitle className="text-base font-semibold truncate">
                      {connector.name}
                    </SheetTitle>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {connector.category.replace("_", " ")}
                    </Badge>
                  </div>
                  <SheetDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                    {connections.length}{" "}
                    {connections.length === 1 ? "connection configured" : "connections configured"}
                  </SheetDescription>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="action"
                onClick={() => {
                  onAddNew();
                }}
                className="gap-1.5 text-xs shrink-0"
              >
                <Plus className="size-3.5" />
                <span>{t("cloud_connectors.add_connection", "Add Connection")}</span>
              </Button>
            </div>

            {/* Connection Selector if multiple connections */}
            {connections.length > 1 && (
              <div className="flex items-center gap-1.5 pt-3 overflow-x-auto pb-1">
                {connections.map((c) => {
                  const isSelected = activeConn?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedConnId(c.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all shrink-0 ${
                        isSelected
                          ? "bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900"
                          : "bg-background text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      {c.display_name}
                    </button>
                  );
                })}
              </div>
            )}
          </SheetHeader>

          {activeConn ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Tab Navigation */}
              <div className="px-6 pt-3 border-b border-border bg-background">
                <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
                  <TabsList className="bg-transparent p-0 gap-4 border-b-0 h-9">
                    <TabsTrigger
                      value="details"
                      className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 text-xs pb-2"
                    >
                      Connection Details
                    </TabsTrigger>
                    <TabsTrigger
                      value="capabilities"
                      className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 text-xs pb-2"
                    >
                      {t("cloud_connectors.capabilities", "Agent Capabilities")} ({connector.capabilities.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="audit"
                      className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 text-xs pb-2"
                    >
                      {t("cloud_connectors.activity_history", "Activity History")}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {actionMessage && (
                  <div
                    className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                      actionMessage.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                        : "border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
                    }`}
                  >
                    {actionMessage.type === "success" ? (
                      <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    )}
                    <span className="font-medium">{actionMessage.text}</span>
                  </div>
                )}

                {activeTab === "details" && (
                  <div className="space-y-5">
                    {/* Status & Overview Banner */}
                    <div className="rounded-xl border border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">{activeConn.display_name}</span>
                          <Badge
                            variant={
                              activeConn.status === "connected"
                                ? "success"
                                : activeConn.status === "expired"
                                ? "warning"
                                : activeConn.status === "error"
                                ? "destructive"
                                : "secondary"
                            }
                            className="text-[10px] capitalize"
                          >
                            {activeConn.status.replace("_", " ")}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={handleCheckStatus}
                            disabled={isCheckingStatus}
                          >
                            {isCheckingStatus ? (
                              <DotmSquare4 className="size-3.5" />
                            ) : (
                              <RefreshCw className="size-3" />
                            )}
                            <span>Check Status</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => onReconnect(activeConn)}
                          >
                            <span>Reconnect</span>
                          </Button>
                        </div>
                      </div>

                      {activeConn.last_error && (
                        <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-950/30 text-[11px] text-red-700 dark:text-red-300">
                          <span className="font-semibold">Last Error: </span>
                          <span>{activeConn.last_error}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Connection ID</span>
                          <CopyableId value={activeConn.id.slice(0, 8)} copyValue={activeConn.id} />
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Workspace ID</span>
                          <CopyableId
                            value={activeConn.workspace_id.slice(0, 8)}
                            copyValue={activeConn.workspace_id}
                          />
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Connected At</span>
                          {activeConn.connected_at ? (
                            <DateTimeCell value={activeConn.connected_at} />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Last Runtime Usage</span>
                          {activeConn.last_used_at ? (
                            <DateTimeCell value={activeConn.last_used_at} />
                          ) : (
                            <span className="text-muted-foreground">Never</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Metadata Card */}
                    {activeConn.metadata && Object.keys(activeConn.metadata).length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Integration Metadata
                        </h4>
                        <div className="rounded-lg border border-border bg-card p-3 space-y-1.5 text-xs">
                          {Object.entries(activeConn.metadata).map(([key, val]) => (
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
                      {activeConn.scopes && activeConn.scopes.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {activeConn.scopes.map((scope) => (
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
                    <div className="rounded-lg border border-border/80 bg-zinc-50 dark:bg-zinc-900/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <KeyRound className="size-4 text-primary" />
                          <span className="text-xs font-semibold">Credential Storage & Encryption</span>
                        </div>
                        {activeConn.key_version && (
                          <Badge variant="outline" className="text-[10px] font-mono">
                            Key: {activeConn.key_version}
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
                        onClick={handleRotateKeys}
                        disabled={isRotating}
                        className="text-xs h-7 gap-1"
                      >
                        {isRotating ? <DotmSquare4 className="size-3.5" /> : <RefreshCw className="size-3" />}
                        <span>{t("cloud_connectors.rotate_keys", "Rotate Encryption Key")}</span>
                      </Button>
                    </div>

                    {/* Danger Zone */}
                    <div className="space-y-2 pt-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                        Destructive Actions
                      </h4>
                      <div className="rounded-lg border border-red-200 dark:border-red-950/60 p-3 bg-red-50/30 dark:bg-red-950/20 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-medium text-red-900 dark:text-red-200">
                            Disconnect Integration
                          </div>
                          <div className="text-[11px] text-red-700/80 dark:text-red-400">
                            Revokes authorization upstream and removes stored credentials.
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDisconnectOpen(true)}
                          className="border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950 text-xs h-8"
                        >
                          <Unplug className="size-3.5 me-1" />
                          <span>{t("cloud_connectors.disconnect", "Disconnect")}</span>
                        </Button>
                      </div>

                      <div className="rounded-lg border border-red-200 dark:border-red-950/60 p-3 bg-red-50/30 dark:bg-red-950/20 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-medium text-red-900 dark:text-red-200">
                            Delete Connection Record
                          </div>
                          <div className="text-[11px] text-red-700/80 dark:text-red-400">
                            Permanently wipes this connection and all associated metadata.
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setConfirmDeleteOpen(true)}
                          className="text-xs h-8"
                        >
                          <Trash2 className="size-3.5 me-1" />
                          <span>{t("cloud_connectors.delete", "Delete")}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "capabilities" && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Authorized agent capabilities available through this connector. AI Agents configured
                      in HarnessForge can invoke these tools server-side without exposing raw credentials.
                    </p>
                    <div className="space-y-2.5">
                      {connector.capabilities.map((cap) => {
                        const hasRequiredScopes =
                          cap.required_scopes.length === 0 ||
                          cap.required_scopes.every((s) => (activeConn.scopes || []).includes(s));

                        return (
                          <div
                            key={cap.name}
                            className="rounded-lg border border-border bg-card p-3.5 space-y-2 transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold">{cap.title}</span>
                                <Badge
                                  variant={
                                    cap.risk_level === "admin"
                                      ? "destructive"
                                      : cap.risk_level === "write"
                                      ? "warning"
                                      : "secondary"
                                  }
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
                )}

                {activeTab === "audit" && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Immutable activity audit log tracking connection creation, credential updates, status
                      checks, and runtime tool accesses.
                    </p>
                    <ActivityLogTimeline
                      auditableType="WorkspaceConnection"
                      auditableId={activeConn.id}
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="space-y-3 max-w-sm">
                <Unplug className="size-8 mx-auto text-muted-foreground/60" />
                <h4 className="text-sm font-semibold">No Active Connections</h4>
                <p className="text-xs text-muted-foreground">
                  Connect {connector.name} to start using this integration across your workspace agents.
                </p>
                <Button size="action" onClick={onAddNew}>
                  <Plus className="size-3.5 me-1.5" />
                  <span>Connect Now</span>
                </Button>
              </div>
            </div>
          )}

          <SheetFooter className="p-4 border-t border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 shrink-0 flex items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmDisconnectOpen}
        onOpenChange={setConfirmDisconnectOpen}
        title="Disconnect Integration"
        description={t(
          "cloud_connectors.confirm_disconnect",
          "Are you sure you want to disconnect this integration? Stored credentials will be cleared and agents using this connector will no longer be able to invoke tools."
        )}
        confirmText="Disconnect"
        loading={isDisconnecting}
        onConfirm={handleDisconnect}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete Connection Record"
        description={t(
          "cloud_connectors.confirm_delete",
          "Are you sure you want to permanently delete this connection record? This action cannot be undone."
        )}
        confirmText="Delete"
        loading={isDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
