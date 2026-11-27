# Dashboard UI Reference Templates

## 1. Canonical List Page (`SimpleCRUDPage`)

```tsx
"use client";

import { FolderGit2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { SimpleCRUDPage } from "@/components/simple-crud-page";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { projectsApi, type ProjectRow } from "@/lib/resources";

const config: SimpleCRUDConfig<ProjectRow> = {
  title: "Projects",
  subtitle: "Manage AI agent repositories and workspace scopes",
  icon: FolderGit2,
  createLabel: "New Project",
  persistenceKey: "projects",
  auditableType: "Project",
  serverSide: true,
  createPermission: "projects:create",
  editPermission: "projects:update",
  deletePermission: "projects:delete",
  restorePermission: "projects:delete",
  forceDeletePermission: "projects:delete",
  listFn: projectsApi.list,
  createFn: projectsApi.create,
  updateFn: projectsApi.update,
  deleteFn: projectsApi.remove,
  restoreFn: projectsApi.restore,
  forceDeleteFn: projectsApi.forceDelete,
  bulkDeleteFn: projectsApi.bulkDelete,
  fields: [
    { name: "name", label: "Name", required: true },
    { name: "slug", label: "Slug", required: true },
  ],
  columns: [
    {
      accessorKey: "uuid",
      header: "ID",
      meta: { label: "ID", copyable: true },
      cell: ({ row }) => (
        <CopyableId value={row.original.uuid.slice(0, 8)} copyValue={row.original.uuid} />
      ),
    },
    { accessorKey: "name", header: "Name", meta: { label: "Name" } },
    {
      accessorKey: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => (
        <Badge variant="success" className="h-auto px-2 py-0.5 text-xs capitalize">
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Created",
      meta: { label: "Created" },
      cell: ({ row }) => <DateTimeCell value={row.original.created_at} />,
    },
  ] as Array<ColumnDef<ProjectRow>>,
};

export default function ProjectsPage() {
  return <SimpleCRUDPage config={config} />;
}
```

## 2. Canonical FastAPI CRUD Endpoint (`app/api/v1/endpoints/<resource>.py`)

```python
from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.modules.projects.models import Project
from app.modules.projects.schemas import ProjectCreate, ProjectResponse, ProjectUpdate
from app.security.permissions import Permission


class ProjectRepository(BaseCrudRepository[Project]):
    searchable_fields = ("name", "slug", "description")
    sortable_fields = ("id", "name", "slug", "environment", "status", "created_at")
    filterable_fields = ("status", "environment")


router = build_crud_router(
    repo=ProjectRepository(Project),
    auditable_type="Project",
    create_schema=ProjectCreate,
    update_schema=ProjectUpdate,
    response_schema=ProjectResponse,
    read_permission=Permission.PROJECTS_READ,
    create_permission=Permission.PROJECTS_CREATE,
    update_permission=Permission.PROJECTS_UPDATE,
    delete_permission=Permission.PROJECTS_DELETE,
)
```
