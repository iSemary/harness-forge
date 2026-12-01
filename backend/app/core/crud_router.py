import csv
import io
import uuid
from typing import Any

from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import BaseCrudRepository, record_activity
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated, api_success
from app.security.permissions import Permission, RoleEnum
from app.security.rbac import CurrentActor, require_permission, require_role


class BulkDeletePayload(BaseModel):
    ids: list[uuid.UUID]


def build_crud_router(
    *,
    repo: BaseCrudRepository[Any],
    auditable_type: str,
    create_schema: type[BaseModel],
    update_schema: type[BaseModel],
    response_schema: type[BaseModel],
    read_permission: Permission,
    create_permission: Permission,
    update_permission: Permission,
    delete_permission: Permission,
    required_role: RoleEnum | None = None,
    extra_dependencies: list[Any] | None = None,
    csv_import_fields: tuple[str, ...] | None = None,
    csv_export_fields: tuple[str, ...] = ("id", "created_at", "updated_at"),
    router: APIRouter | None = None,
    include_create: bool = True,
    db_dependency: Any = None,
    after_mutate: Any = None,
    list_schema: type[BaseModel] | None = None,
    detail_schema: type[BaseModel] | None = None,
) -> APIRouter:
    """Build a standard reference-contract CRUD router with soft deletes, bulk delete, export, and audit logging.

    Args:
        list_schema: Optional lean projection schema for the list endpoint.
            Defaults to `response_schema` when not provided.
        detail_schema: Optional full record schema for get/create/update/restore.
            Defaults to `response_schema` when not provided.
    """
    router = router or APIRouter()

    if db_dependency is None:
        from app.api.deps import get_request_db
        db_dependency = get_request_db

    deps = list(extra_dependencies or [])
    if required_role:
        deps.append(Depends(require_role(required_role)))

    list_response_schema = list_schema or response_schema
    detail_response_schema = detail_schema or response_schema

    def _serialize(obj: Any, schema: type[BaseModel] | None = None) -> dict[str, Any]:
        target = schema or detail_response_schema
        return target.model_validate(obj).model_dump(mode="json")

    def _serialize_list(obj: Any) -> dict[str, Any]:
        return list_response_schema.model_validate(obj).model_dump(mode="json")

    @router.get("", dependencies=deps)
    async def list_records(
        params: TableListParams = Depends(parse_table_list_params),
        actor: CurrentActor = Depends(require_permission(read_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        rows, total = await repo.list_paginated(db, rec_tenant_id, params)
        items = [_serialize_list(r) for r in rows]
        return api_paginated(items=items, total=total, page=params.page, per_page=params.per_page)

    @router.get("/export", dependencies=deps)
    async def export_csv(
        params: TableListParams = Depends(parse_table_list_params),
        actor: CurrentActor = Depends(require_permission(read_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        params.return_all = True
        params.per_page = -1
        rows, _ = await repo.list_paginated(db, rec_tenant_id, params)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(csv_export_fields)
        for row in rows:
            serialized = _serialize(row)
            writer.writerow([serialized.get(col, "") for col in csv_export_fields])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="{auditable_type.lower()}s.csv"',
            },
        )

    if csv_import_fields:

        @router.post("/import", dependencies=deps)
        async def import_csv(
            file: UploadFile = File(...),
            actor: CurrentActor = Depends(require_permission(create_permission)),
            db: AsyncSession = Depends(db_dependency),
        ):
            rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
            raw = (await file.read()).decode("utf-8", errors="replace")
            reader = csv.DictReader(io.StringIO(raw))
            imported = 0
            errors: list[str] = []
            for idx, row in enumerate(reader, start=2):
                try:
                    filtered = {k: row[k] for k in csv_import_fields if k in row and row[k] != ""}
                    validated = create_schema.model_validate(filtered)
                    obj = await repo.create(
                        db,
                        validated.model_dump(exclude_unset=True),
                        tenant_id=rec_tenant_id,
                    )
                    await record_activity(
                        db,
                        tenant_id=rec_tenant_id,
                        actor_id=actor.user_id,
                        actor_name=actor.full_name,
                        actor_email=actor.email,
                        auditable_type=auditable_type,
                        auditable_id=obj.id,
                        event="created",
                        new_values=validated.model_dump(mode="json"),
                    )
                    if after_mutate:
                        await after_mutate(db, obj, "created")
                    imported += 1
                except Exception as exc:
                    errors.append(f"Row {idx}: {exc}")
            await db.commit()
            return api_success(
                data={"imported": imported, "errors": errors},
                message=f"Imported {imported} record(s)",
            )

    @router.post("/bulk-delete", dependencies=deps)
    async def bulk_delete_records(
        payload: BulkDeletePayload,
        actor: CurrentActor = Depends(require_permission(delete_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        count = await repo.bulk_soft_delete(db, payload.ids, tenant_id=rec_tenant_id)
        for rec_id in payload.ids:
            await record_activity(
                db,
                tenant_id=rec_tenant_id,
                actor_id=actor.user_id,
                actor_name=actor.full_name,
                actor_email=actor.email,
                auditable_type=auditable_type,
                auditable_id=rec_id,
                event="deleted",
            )
            if after_mutate:
                await after_mutate(db, rec_id, "bulk_deleted")
        await db.commit()
        return api_success(data=None, message=f"{count} record(s) deleted successfully")

    if include_create:

        @router.post("", status_code=status.HTTP_201_CREATED, dependencies=deps)
        async def create_record(
            request: Request,
            actor: CurrentActor = Depends(require_permission(create_permission)),
            db: AsyncSession = Depends(db_dependency),
        ):
            rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
            body = await request.json()
            payload = create_schema.model_validate(body)
            data = payload.model_dump()
            obj = await repo.create(db, data, tenant_id=rec_tenant_id)
            await record_activity(
                db,
                tenant_id=rec_tenant_id,
                actor_id=actor.user_id,
                actor_name=actor.full_name,
                actor_email=actor.email,
                auditable_type=auditable_type,
                auditable_id=obj.id,
                event="created",
                new_values=payload.model_dump(mode="json"),
            )
            if after_mutate:
                await after_mutate(db, obj, "created")
            await db.commit()
            return api_success(
                data=_serialize(obj),
                message=f"{auditable_type} created successfully",
                status_code=status.HTTP_201_CREATED,
            )

    @router.get("/{record_id}", dependencies=deps)
    async def get_record(
        record_id: uuid.UUID,
        actor: CurrentActor = Depends(require_permission(read_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        obj = await repo.get_by_id(db, record_id, tenant_id=rec_tenant_id, include_trashed=False)
        return api_success(data=_serialize(obj))

    @router.put("/{record_id}", dependencies=deps)
    async def update_record(
        record_id: uuid.UUID,
        request: Request,
        actor: CurrentActor = Depends(require_permission(update_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        body = await request.json()
        payload = update_schema.model_validate(body)
        data = payload.model_dump(exclude_unset=True)
        obj, old_values = await repo.update(db, record_id, data, tenant_id=rec_tenant_id)
        await record_activity(
            db,
            tenant_id=rec_tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type=auditable_type,
            auditable_id=obj.id,
            event="updated",
            old_values={k: str(v) if isinstance(v, uuid.UUID) else v for k, v in old_values.items()},
            new_values=payload.model_dump(mode="json", exclude_unset=True),
        )
        if after_mutate:
            await after_mutate(db, obj, "updated")
        await db.commit()
        return api_success(data=_serialize(obj), message=f"{auditable_type} updated successfully")

    @router.patch("/{record_id}", dependencies=deps)
    async def partial_update_record(
        record_id: uuid.UUID,
        request: Request,
        actor: CurrentActor = Depends(require_permission(update_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        """Partially update a single record.

        Same permission, validation, audit logging and response envelope
        as PUT; only the fields present in the body are changed.
        The agent-builder frontend saves workflow_graph via PATCH.

        Args:
            record_id: UUID of the record to update.
            request: HTTP request carrying the partial update body.
            actor: Authenticated current actor with update permission.
            db: Tenant-scoped async database session.

        Returns:
            Serialized record in the standard success envelope.

        Raises:
            HTTPException: 404 if the record is not found.
        """
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        body = await request.json()
        payload = update_schema.model_validate(body)
        data = payload.model_dump(exclude_unset=True)
        obj, old_values = await repo.update(db, record_id, data, tenant_id=rec_tenant_id)
        await record_activity(
            db,
            tenant_id=rec_tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type=auditable_type,
            auditable_id=obj.id,
            event="updated",
            old_values={k: str(v) if isinstance(v, uuid.UUID) else v for k, v in old_values.items()},
            new_values=payload.model_dump(mode="json", exclude_unset=True),
        )
        if after_mutate:
            await after_mutate(db, obj, "updated")
        await db.commit()
        return api_success(data=_serialize(obj), message=f"{auditable_type} updated successfully")

    @router.delete("/{record_id}", dependencies=deps)
    async def delete_record(
        record_id: uuid.UUID,
        actor: CurrentActor = Depends(require_permission(delete_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        await repo.soft_delete(db, record_id, tenant_id=rec_tenant_id)
        await record_activity(
            db,
            tenant_id=rec_tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type=auditable_type,
            auditable_id=record_id,
            event="deleted",
        )
        if after_mutate:
            await after_mutate(db, record_id, "deleted")
        await db.commit()
        return api_success(data=None, message=f"{auditable_type} deleted successfully")

    @router.post("/{record_id}/restore", dependencies=deps)
    async def restore_record(
        record_id: uuid.UUID,
        actor: CurrentActor = Depends(require_permission(delete_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        obj = await repo.restore(db, record_id, tenant_id=rec_tenant_id)
        await record_activity(
            db,
            tenant_id=rec_tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type=auditable_type,
            auditable_id=record_id,
            event="restored",
        )
        if after_mutate:
            await after_mutate(db, obj, "restored")
        await db.commit()
        return api_success(data=_serialize(obj), message=f"{auditable_type} restored successfully")

    @router.delete("/{record_id}/force", dependencies=deps)
    async def force_delete_record(
        record_id: uuid.UUID,
        actor: CurrentActor = Depends(require_permission(delete_permission)),
        db: AsyncSession = Depends(db_dependency),
    ):
        rec_tenant_id = actor.tenant_id if getattr(repo, "tenant_scoped", True) else None
        await repo.force_delete(db, record_id, tenant_id=rec_tenant_id)
        await record_activity(
            db,
            tenant_id=rec_tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type=auditable_type,
            auditable_id=record_id,
            event="force_deleted",
        )
        if after_mutate:
            await after_mutate(db, record_id, "force_deleted")
        await db.commit()
        return api_success(data=None, message=f"{auditable_type} permanently deleted")

    return router
