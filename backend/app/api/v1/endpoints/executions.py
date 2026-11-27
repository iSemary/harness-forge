from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.modules.executions.models import Execution
from app.modules.executions.schemas import ExecutionCreate, ExecutionResponse, ExecutionUpdate
from app.security.permissions import Permission


class ExecutionRepository(BaseCrudRepository[Execution]):
    searchable_fields = ("run_code", "summary", "trigger_type")
    sortable_fields = ("id", "run_code", "trigger_type", "status", "tokens_used", "duration_ms", "created_at")
    filterable_fields = ("status", "trigger_type")


router = build_crud_router(
    repo=ExecutionRepository(Execution),
    auditable_type="Execution",
    create_schema=ExecutionCreate,
    update_schema=ExecutionUpdate,
    response_schema=ExecutionResponse,
    read_permission=Permission.EXECUTIONS_READ,
    create_permission=Permission.EXECUTIONS_RUN,
    update_permission=Permission.EXECUTIONS_REVIEW,
    delete_permission=Permission.EXECUTIONS_REVIEW,
    csv_export_fields=("id", "run_code", "trigger_type", "status", "tokens_used", "duration_ms", "created_at"),
)
