"use client";

import React, { useState } from "react";
import { useI18n } from "@/context/i18n-context";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cloudConnectorsApi,
  type CloudConnectorRow,
  type WorkspaceConnectionRow,
} from "@/lib/resources";
import { SHEET_TABS, type DangerActionId, type SheetTabId } from "./manage-connection/config";
import {
  ActionMessageBanner,
  type ActionMessage,
} from "./manage-connection/components/action-message";
import { AuditTab } from "./manage-connection/components/audit-tab";
import { CapabilitiesTab } from "./manage-connection/components/capabilities-tab";
import { ConnectionConfirmDialogs } from "./manage-connection/components/confirm-dialogs";
import { ConnectionEmptyState } from "./manage-connection/components/empty-state";
import { ConnectionHeader } from "./manage-connection/components/connection-header";
import { DetailsTab } from "./manage-connection/components/details-tab";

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
  const [activeTab, setActiveTab] = useState<SheetTabId>("details");
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<ActionMessage | null>(null);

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

  const handleDangerAction = (id: DangerActionId) => {
    if (id === "disconnect") setConfirmDisconnectOpen(true);
    else setConfirmDeleteOpen(true);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl flex flex-col p-0 overflow-hidden"
        >
          <ConnectionHeader
            connector={connector}
            connections={connections}
            activeConnId={activeConn?.id ?? null}
            onSelectConn={(id) => setSelectedConnId(id)}
            onAddNew={onAddNew}
          />

          {activeConn ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Tab Navigation */}
              <div className="px-6 pt-3 border-b border-border bg-background">
                <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as SheetTabId)}>
                  <TabsList className="bg-transparent p-0 gap-4 border-b-0 h-9">
                    {SHEET_TABS.map((tab) => (
                      <TabsTrigger
                        key={tab.value}
                        value={tab.value}
                        className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 text-xs pb-2"
                      >
                        {tab.labelKey ? t(tab.labelKey, tab.labelFallback) : tab.labelFallback}
                        {tab.showCapabilityCount ? ` (${connector.capabilities.length})` : null}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <ActionMessageBanner message={actionMessage} />

                {activeTab === "details" && (
                  <DetailsTab
                    conn={activeConn}
                    isCheckingStatus={isCheckingStatus}
                    isRotating={isRotating}
                    onCheckStatus={handleCheckStatus}
                    onReconnect={onReconnect}
                    onRotateKeys={handleRotateKeys}
                    onDangerAction={handleDangerAction}
                  />
                )}

                {activeTab === "capabilities" && (
                  <CapabilitiesTab connector={connector} conn={activeConn} />
                )}

                {activeTab === "audit" && <AuditTab connectionId={activeConn.id} />}
              </div>
            </div>
          ) : (
            <ConnectionEmptyState connectorName={connector.name} onAddNew={onAddNew} />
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
      <ConnectionConfirmDialogs
        disconnectOpen={confirmDisconnectOpen}
        onDisconnectOpenChange={setConfirmDisconnectOpen}
        deleteOpen={confirmDeleteOpen}
        onDeleteOpenChange={setConfirmDeleteOpen}
        isDisconnecting={isDisconnecting}
        isDeleting={isDeleting}
        onDisconnect={handleDisconnect}
        onDelete={handleDelete}
      />
    </>
  );
}
