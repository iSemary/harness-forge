"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Filter,
  Layers,
  Plug,
  RefreshCw,
  Search,
  Server,
  Terminal,
  Unplug,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { ConnectCredentialsSheet } from "./connect-credentials-sheet";
import { ConnectorCard } from "./connector-card";
import { ManageConnectionSheet } from "./manage-connection-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  cloudConnectorsApi,
  type CloudConnectorRow,
  type WorkspaceConnectionRow,
} from "@/lib/resources";

const CATEGORIES = [
  { id: "all", label: "All Integrations" },
  { id: "developer_tools", label: "Developer Tools" },
  { id: "cloud_providers", label: "Cloud Providers" },
  { id: "communication", label: "Communication" },
];

export function CloudConnectorsView() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const searchParams = useSearchParams();

  const [connectors, setConnectors] = useState<CloudConnectorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [credentialsSheetConnector, setCredentialsSheetConnector] = useState<CloudConnectorRow | null>(null);
  const [credentialsSheetOpen, setCredentialsSheetOpen] = useState(false);

  const [manageSheetConnector, setManageSheetConnector] = useState<CloudConnectorRow | null>(null);
  const [manageSheetOpen, setManageSheetOpen] = useState(false);

  const [toastBanner, setToastBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const fetchConnectors = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cloudConnectorsApi.list();
      setConnectors(data);
    } catch (err) {
      console.error("Failed to load cloud connectors:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConnectors();
  }, [fetchConnectors]);

  // Inspect OAuth callback return query parameters
  useEffect(() => {
    const statusParam = searchParams.get("connector_status");
    const providerParam = searchParams.get("provider");
    const messageParam = searchParams.get("message");
    const errorParam = searchParams.get("error");

    if (statusParam === "success") {
      setToastBanner({
        type: "success",
        message: messageParam || `Successfully connected ${providerParam?.toUpperCase() || "integration"}.`,
      });
      fetchConnectors();
      if (typeof window !== "undefined") {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } else if (statusParam === "error" || errorParam) {
      setToastBanner({
        type: "error",
        message: messageParam || errorParam || "Integration connection failed.",
      });
      if (typeof window !== "undefined") {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [searchParams, fetchConnectors]);

  // KPI computations
  const totalIntegrations = connectors.length;
  const connectedCount = connectors.filter((c) => c.workspace_status === "connected").length;
  const developerToolsConnected = connectors.filter(
    (c) => c.category === "developer_tools" && c.workspace_status === "connected"
  ).length;
  const cloudConnected = connectors.filter(
    (c) => c.category === "cloud_providers" && c.workspace_status === "connected"
  ).length;

  // Filtered view
  const filteredConnectors = useMemo(() => {
    return connectors.filter((c) => {
      if (selectedCategory !== "all" && c.category !== selectedCategory) {
        return false;
      }
      if (selectedStatus !== "all" && c.workspace_status !== selectedStatus) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchName = c.name.toLowerCase().includes(query);
        const matchProvider = c.provider.toLowerCase().includes(query);
        const matchDesc = c.description.toLowerCase().includes(query);
        if (!matchName && !matchProvider && !matchDesc) {
          return false;
        }
      }
      return true;
    });
  }, [connectors, selectedCategory, selectedStatus, searchQuery]);

  const handleOpenCredentials = (connector: CloudConnectorRow) => {
    setCredentialsSheetConnector(connector);
    setCredentialsSheetOpen(true);
  };

  const handleOpenManage = (connector: CloudConnectorRow) => {
    setManageSheetConnector(connector);
    setManageSheetOpen(true);
  };

  const handleCredentialsSuccess = (provider: string) => {
    setToastBanner({
      type: "success",
      message: `Successfully connected ${provider.toUpperCase()}.`,
    });
    fetchConnectors();
  };

  const handleReconnectFromManage = (conn: WorkspaceConnectionRow) => {
    const parent = connectors.find((c) => c.provider === conn.provider);
    if (!parent) return;

    if (parent.authentication_type === "credentials") {
      setManageSheetOpen(false);
      handleOpenCredentials(parent);
    } else {
      cloudConnectorsApi
        .reconnect(conn.id, { return_url: window.location.pathname })
        .then((resp) => {
          if (resp?.authorization_url) {
            window.location.assign(resp.authorization_url);
          }
        })
        .catch((err) => {
          setToastBanner({
            type: "error",
            message: err.response?.data?.message || err.message || "Failed to initiate reconnect.",
          });
        });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={t("cloud_connectors.title", "Cloud Connectors")}
        subtitle={t(
          "cloud_connectors.subtitle",
          "Connect external cloud providers, developer platforms, and messaging tools to power authorized agent capabilities."
        )}
        actions={
          <Button
            variant="outline"
            size="action"
            onClick={fetchConnectors}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {/* Toast Banner */}
      {toastBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium transition-all ${
            toastBanner.type === "success"
              ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50/80 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {toastBanner.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <Unplug className="size-4 shrink-0" />
            )}
            <span>{toastBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards with 36-Segmented Micro-bar Progress */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Available Integrations */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Supported Providers</span>
            <div className="size-7 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-muted-foreground">
              <Plug className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {loading ? <Skeleton className="h-8 w-14" /> : totalIntegrations}
            </div>
            <div className="text-[11px] text-muted-foreground">Initial platform inventory</div>
          </div>
          <SegmentedProgress value={totalIntegrations} max={totalIntegrations || 8} segments={36} />
        </div>

        {/* Card 2: Connected */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Active Connections</span>
            <div className="size-7 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight tabular-nums font-mono text-emerald-600 dark:text-emerald-400">
              {loading ? <Skeleton className="h-8 w-14" /> : connectedCount}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {connectedCount === 0 ? "No active connections" : `${connectedCount} integrations online`}
            </div>
          </div>
          <SegmentedProgress value={connectedCount} max={totalIntegrations || 8} segments={36} />
        </div>

        {/* Card 3: Developer Tools */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Developer Tools</span>
            <div className="size-7 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Terminal className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {loading ? <Skeleton className="h-8 w-14" /> : `${developerToolsConnected} / 3`}
            </div>
            <div className="text-[11px] text-muted-foreground">GitHub, GitLab, Bitbucket</div>
          </div>
          <SegmentedProgress value={developerToolsConnected} max={3} segments={36} />
        </div>

        {/* Card 4: Cloud Infrastructure */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Cloud Providers</span>
            <div className="size-7 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Server className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight tabular-nums font-mono">
              {loading ? <Skeleton className="h-8 w-14" /> : `${cloudConnected} / 3`}
            </div>
            <div className="text-[11px] text-muted-foreground">AWS, Google Cloud, Azure</div>
          </div>
          <SegmentedProgress value={cloudConnected} max={3} segments={36} />
        </div>
      </div>

      {/* Toolbar: Category Filters, Status Filter, Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
        {/* Category Pill Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
                  isSelected
                    ? "bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-900"
                    : "bg-zinc-100/80 text-muted-foreground hover:text-foreground dark:bg-zinc-800/60"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Status Dropdown & Search Input */}
        <div className="flex items-center gap-2">
          <Select value={selectedStatus} onValueChange={(val) => setSelectedStatus(val || "all")}>
            <SelectTrigger className="h-9 w-36 text-xs bg-background">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All Statuses
              </SelectItem>
              <SelectItem value="connected" className="text-xs">
                Connected
              </SelectItem>
              <SelectItem value="not_connected" className="text-xs">
                Not Connected
              </SelectItem>
              <SelectItem value="expired" className="text-xs">
                Expired
              </SelectItem>
              <SelectItem value="error" className="text-xs">
                Error
              </SelectItem>
            </SelectContent>
          </Select>

          <div className="relative w-full md:w-64">
            <Search className="size-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search integrations..."
              className="h-9 ps-9 text-xs bg-background"
            />
          </div>
        </div>
      </div>

      {/* Integration Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-11 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-10 w-full" />
              <div className="pt-3 border-t border-border flex justify-between items-center">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredConnectors.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center bg-card">
          <div className="max-w-sm mx-auto space-y-3">
            <Unplug className="size-8 mx-auto text-muted-foreground/60" />
            <h4 className="text-sm font-semibold">No Integrations Found</h4>
            <p className="text-xs text-muted-foreground">
              No cloud connectors match the current filter criteria or search query.
            </p>
            {(selectedCategory !== "all" || selectedStatus !== "all" || searchQuery) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedStatus("all");
                  setSearchQuery("");
                }}
                className="text-xs"
              >
                Reset Filters
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredConnectors.map((c) => (
            <ConnectorCard
              key={c.provider}
              connector={c}
              onOpenCredentials={handleOpenCredentials}
              onOpenManage={handleOpenManage}
              onRefresh={fetchConnectors}
            />
          ))}
        </div>
      )}

      {/* Manual Credentials Sheet */}
      <ConnectCredentialsSheet
        connector={credentialsSheetConnector}
        open={credentialsSheetOpen}
        onOpenChange={setCredentialsSheetOpen}
        onSuccess={handleCredentialsSuccess}
      />

      {/* Manage Connection Sheet */}
      <ManageConnectionSheet
        connector={manageSheetConnector}
        open={manageSheetOpen}
        onOpenChange={setManageSheetOpen}
        onRefresh={fetchConnectors}
        onAddNew={() => {
          if (!manageSheetConnector) return;
          setManageSheetOpen(false);
          if (manageSheetConnector.authentication_type === "credentials") {
            handleOpenCredentials(manageSheetConnector);
          } else {
            cloudConnectorsApi
              .initiateOAuth(manageSheetConnector.provider, {
                return_url: window.location.pathname,
              })
              .then((resp) => {
                if (resp.authorization_url) {
                  window.location.assign(resp.authorization_url);
                }
              })
              .catch((err) => {
                setToastBanner({
                  type: "error",
                  message: err.response?.data?.message || err.message || "Failed to initiate OAuth.",
                });
              });
          }
        }}
        onReconnect={handleReconnectFromManage}
      />
    </div>
  );
}
