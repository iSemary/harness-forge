# Backend API Contract Templates

## 1. Service Method Template

```python
class {Entity}Service:
    """Application service for {entity} operations.

    Delegates data access to {Entity}Repository.
    Business logic (validation, orchestration) lives here.
    """

    @classmethod
    async def get_{entity}(cls, db: AsyncSession, {entity}_id: uuid.UUID) -> dict[str, Any]:
        """Retrieve a single {entity} by ID.

        Args:
            db: Async database session.
            {entity}_id: UUID of the {entity} to fetch.

        Returns:
            Serialized {entity} dictionary.

        Raises:
            HTTPException: 404 if the {entity} is not found.
        """
        obj = await _{entity}_repo.get_by_id(db, {entity}_id)
        if not obj:
            raise HTTPException(status_code=404, detail="{Entity} not found")
        return {...}
```

## 2. Repository Template

```python
class {Entity}Repository(BaseRepository[{Entity}]):
    """Repository for {Entity} persistence operations."""

    def __init__(self):
        super().__init__({Entity})
        self.tenant_scoped = True
        self.searchable_fields = ("name",)
        self.sortable_fields = ("id", "created_at", "updated_at")

    async def get_by_slug(self, db: AsyncSession, slug: str) -> {Entity} | None:
        """Retrieve an {entity} by slug.

        Args:
            db: Async database session.
            slug: Slug to look up.

        Returns:
            {Entity} instance if found, None otherwise.
        """
        stmt = select({Entity}).where({Entity}.slug == slug, {Entity}.deleted_at.is_(None))
        return (await db.execute(stmt)).scalar_one_or_none()
```

## 3. Endpoint Template

```python
@router.get("/{entity}s/{entity_id}")
async def get_{entity}(
    {entity}_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.{ENTITY_UPPER}_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """Retrieve a single {entity} by ID.

    Args:
        {entity}_id: UUID of the {entity} to fetch.
        actor: Authenticated current actor with {ENTITY_UPPER}:read permission.
        db: Tenant-scoped async database session.

    Returns:
        Serialized {entity} resource.

    Raises:
        HTTPException: 404 if the {entity} is not found.
    """
    obj = await {Entity}Service.get_{entity}(db, {entity}_id)
    return api_success(data={Entity}Response.model_validate(obj).model_dump(mode="json"))
```

## 4. List Endpoint with Lean Projection Template

```python
@router.get("/{entity}s")
async def list_{entity}s(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = Query(None),
    actor: CurrentActor = Depends(require_permission(Permission.{ENTITY_UPPER}_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """List {entity}s with pagination and optional search.

    Returns only frontend-needed fields via {Entity}ListResponse.
    """
    skip = (page - 1) * per_page
    rows, total = await _{entity}_repo.list_paginated(db, actor.tenant_id, params)
    items = [{Entity}ListResponse.model_validate(r).model_dump(mode="json") for r in rows]
    return api_paginated(items=items, total=total, page=page, per_page=per_page)
```

## 5. Error Response Template

```python
return api_error(
    message="{Entity} not found",
    status_code=status.HTTP_404_NOT_FOUND,
    code=ErrorCode.NOT_FOUND,
    field="{entity}_id",
    details={"provided_id": str({entity}_id)},
)
```

## 6. `build_crud_router` with Field Projection Template

```python
router = build_crud_router(
    repo={Entity}Repository({Entity}),
    auditable_type="{Entity}",
    create_schema={Entity}Create,
    update_schema={Entity}Update,
    response_schema={Entity}Response,
    list_schema={Entity}ListResponse,      # lean projection for list
    detail_schema={Entity}Response,        # full record for detail/create/update
    read_permission=Permission.{ENTITY_UPPER}_READ,
    create_permission=Permission.{ENTITY_UPPER}_CREATE,
    update_permission=Permission.{ENTITY_UPPER}_UPDATE,
    delete_permission=Permission.{ENTITY_UPPER}_DELETE,
)
```