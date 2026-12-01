"use client";

import { ActivityLogTimeline } from "@/components/activity-log-button";

export function AuditTab({ connectionId }: { connectionId: string }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Immutable activity audit log tracking connection creation, credential updates, status
        checks, and runtime tool accesses.
      </p>
      <ActivityLogTimeline
        auditableType="WorkspaceConnection"
        auditableId={connectionId}
      />
    </div>
  );
}
