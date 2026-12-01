"use client";

import { Plus, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ConnectionEmptyStateProps {
  connectorName: string;
  onAddNew: () => void;
}

export function ConnectionEmptyState({ connectorName, onAddNew }: ConnectionEmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-8 text-center">
      <div className="space-y-3 max-w-sm">
        <Unplug className="size-8 mx-auto text-muted-foreground/60" />
        <h4 className="text-sm font-semibold">No Active Connections</h4>
        <p className="text-xs text-muted-foreground">
          Connect {connectorName} to start using this integration across your workspace agents.
        </p>
        <Button size="action" onClick={onAddNew}>
          <Plus className="size-3.5 me-1.5" />
          <span>Connect Now</span>
        </Button>
      </div>
    </div>
  );
}
