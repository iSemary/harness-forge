# Activity Logs Code Templates & Patterns

Copy-pasteable backend and frontend patterns complying with [`.skills/activity-logs/SKILL.md`](SKILL.md).

---

## 1. Backend: Recording an Activity Event

Use `record_activity` from `app.core.crud`. Request metadata (`ip_address`, `user_agent`, `url`) will be automatically filled from `current_request_meta`:

```python
from app.core.crud import record_activity
from sqlalchemy.ext.asyncio import AsyncSession

async def update_custom_resource(
    db: AsyncSession,
    tenant_id: uuid.UUID | None,
    actor_id: uuid.UUID | None,
    actor_email: str,
    actor_name: str | None,
    resource_id: str,
    old_data: dict,
    new_data: dict,
) -> None:
    # 1. Perform database mutation
    ...

    # 2. Record immutable activity log with diffs
    await record_activity(
        db,
        tenant_id=tenant_id,
        actor_id=actor_id,
        actor_email=actor_email,
        actor_name=actor_name,
        event="updated",
        auditable_type="CustomResource",
        auditable_id=resource_id,
        old_values=old_data,
        new_values=new_data,
        # ip_address, user_agent, url automatically inferred if omitted
    )
```

---

## 2. Backend: Service Layer Querying & Aggregation

Use `ActivityLogService` in `app.modules.audit.service`:

```python
from app.core.query import TableListParams
from app.modules.audit.service import ActivityLogService
from sqlalchemy.ext.asyncio import AsyncSession

async def get_tenant_audit_data(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    params: TableListParams,
):
    # Paginated log stream
    logs, total = await ActivityLogService.list_paginated(
        db,
        tenant_id=tenant_id,
        params=params,
        landlord=False,
    )

    # Aggregated KPI statistics
    stats = await ActivityLogService.get_statistics(
        db,
        tenant_id=tenant_id,
        params=params,
        landlord=False,
    )

    return {"logs": logs, "total": total, "stats": stats}
```

---

## 3. Backend: Endpoint with RBAC & Entity Fallback

```python
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated
from app.modules.audit.service import ActivityLogService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, get_current_actor

router = APIRouter()

RESOURCE_PERMISSIONS = {
    "Project": Permission.PROJECTS_READ,
    "Agent": Permission.AGENTS_READ,
}

@router.get("")
async def list_logs(
    params: TableListParams = Depends(parse_table_list_params),
    auditable_type: str | None = Query(default=None),
    auditable_id: str | None = Query(default=None),
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_db),
):
    # Verify permission or allow entity-level fallback
    has_global = actor.has_permission(Permission.ACTIVITY_LOGS_READ)
    has_entity = (
        auditable_type
        and auditable_id
        and actor.has_permission(RESOURCE_PERMISSIONS.get(auditable_type))
    )
    if not (has_global or has_entity):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to access activity logs.",
        )

    items, total = await ActivityLogService.list_paginated(
        db,
        tenant_id=actor.tenant_id,
        params=params,
        auditable_type=auditable_type,
        auditable_id=auditable_id,
    )
    return api_paginated(items=items, total=total, page=params.page, per_page=params.per_page)
```

---

## 4. Frontend: Mounting the Activity Logs View

```tsx
"use client";

import React from "react";
import { ActivityLogsView } from "@/components/activity-logs/activity-logs-view";
import { useAuth } from "@/context/auth-context";
import { isLandlordHost } from "@/lib/tenant";

export default function ActivityLogsPage() {
  const { user } = useAuth();
  const isLandlord = Boolean(
    user?.is_landlord ||
    (typeof window !== "undefined" && isLandlordHost(window.location.host))
  );

  return <ActivityLogsView portal={isLandlord ? "landlord" : "tenant"} />;
}
```

---

## 5. Frontend: Embedding Per-Record Audit History Button

```tsx
import { ActivityLogButton } from "@/components/activity-log-button";

export function ResourceTableRowActions({ row }: { row: CustomResourceRow }) {
  return (
    <div className="flex items-center gap-1">
      <ActivityLogButton
        auditableType="CustomResource"
        auditableId={row.id}
        label="View audit history"
      />
    </div>
  );
}
```

---

## 6. Frontend: Computing and Inspecting Diffs

```tsx
import { computeAuditDiff } from "@/components/activity-logs/activity-log-changes-table";
import { ActivityLogDetailModal } from "@/components/activity-logs/activity-log-detail-modal";

const diffs = computeAuditDiff(log.old_values, log.new_values);
// diffs: Array<{ key: string, displayLabel: string, oldValue: unknown, newValue: unknown, type: "added" | "removed" | "modified" | "unchanged" }>
```
