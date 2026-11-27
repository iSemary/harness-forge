from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.modules.projects.models import Project
from app.modules.projects.schemas import ProjectCreate, ProjectResponse, ProjectUpdate
from app.security.permissions import Permission


class ProjectRepository(BaseCrudRepository[Project]):
    searchable_fields = ("name", "slug", "description")
    sortable_fields = ("id", "name", "slug", "environment", "status", "created_at", "updated_at")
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
    csv_import_fields=("name", "slug", "environment", "status", "repo_url", "description"),
    csv_export_fields=("id", "name", "slug", "environment", "status", "repo_url", "created_at"),
)
