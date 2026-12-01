"use client";

import { Plus } from "lucide-react";
import { useI18n } from "@/context/i18n-context";
import { ProviderIcon } from "../../provider-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  CloudConnectorRow,
  WorkspaceConnectionRow,
} from "@/lib/resources";

interface ConnectionHeaderProps {
  connector: CloudConnectorRow;
  connections: WorkspaceConnectionRow[];
  activeConnId: string | null;
  onSelectConn: (id: string) => void;
  onAddNew: () => void;
}

export function ConnectionHeader({
  connector,
  connections,
  activeConnId,
  onSelectConn,
  onAddNew,
}: ConnectionHeaderProps) {
  const { t } = useI18n();

  return (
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
            const isSelected = activeConnId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectConn(c.id)}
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
  );
}
