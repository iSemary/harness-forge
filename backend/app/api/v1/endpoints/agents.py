from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.modules.agents.models import Agent
from app.modules.agents.schemas import AgentCreate, AgentListResponse, AgentResponse, AgentUpdate
from app.security.permissions import Permission


class AgentRepository(BaseCrudRepository[Agent]):
    searchable_fields = ("name", "role", "model")
    sortable_fields = ("id", "name", "role", "model", "status", "created_at", "updated_at")
    filterable_fields = ("status", "model")


router = build_crud_router(
    repo=AgentRepository(Agent),
    auditable_type="Agent",
    create_schema=AgentCreate,
    update_schema=AgentUpdate,
    response_schema=AgentResponse,
    list_schema=AgentListResponse,
    detail_schema=AgentResponse,
    read_permission=Permission.AGENTS_READ,
    create_permission=Permission.AGENTS_CREATE,
    update_permission=Permission.AGENTS_UPDATE,
    delete_permission=Permission.AGENTS_DELETE,
    csv_import_fields=("name", "role", "model", "status", "temperature", "system_prompt"),
    csv_export_fields=("id", "name", "role", "model", "status", "temperature", "created_at"),
)
