# API Versioning Templates & Patterns

Copy-pasteable templates for creating scalable versioned endpoints complying with [`.skills/api-versioning/SKILL.md`](SKILL.md).

---

## 1. Creating a New Versioned Endpoint Router

File: `backend/app/api/v1/endpoints/agents.py`

```python
import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.security.permissions import Permission
from app.security.rbac import require_permission, CurrentActor
from app.modules.agents.service import AgentService
from app.modules.agents.schemas import AgentCreate, AgentResponse

router = APIRouter()

@router.get("", response_model=List[AgentResponse])
async def list_agents(
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_READ)),
    db: AsyncSession = Depends(get_db),
):
    return await AgentService.list_by_tenant(db, tenant_id=actor.tenant_id)

@router.post("", response_model=AgentResponse, status_code=status.HTTP_201_CREATED)
async def create_agent(
    payload: AgentCreate,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_CREATE)),
    db: AsyncSession = Depends(get_db),
):
    return await AgentService.create(db, tenant_id=actor.tenant_id, data=payload)
```

---

## 2. Registering in the Aggregator Router

File: `backend/app/api/v1/router.py`

```python
from fastapi import APIRouter
from app.api.v1.endpoints import health, auth, tenants, agents

api_v1_router = APIRouter()

api_v1_router.include_router(health.router, prefix="/health", tags=["Health"])
api_v1_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_v1_router.include_router(tenants.router, prefix="/tenants", tags=["Tenants"])
api_v1_router.include_router(agents.router, prefix="/agents", tags=["Agents"])
```

---

## 3. Writing a Pytest Verification Test for `/apis/v1/<resource>`

File: `backend/tests/api/v1/test_agents.py`

```python
import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_list_agents_v1_route(client: AsyncClient):
    response = await client.get(
        "/apis/v1/agents",
        headers={"Host": "demo.harness-forge.test"},
    )
    # Ensure route resolves under /apis/v1/ and does not return 404
    assert response.status_code != 404

@pytest.mark.asyncio
async def test_legacy_path_returns_404(client: AsyncClient):
    response = await client.get(
        "/api/v1/agents",
        headers={"Host": "demo.harness-forge.test"},
    )
    assert response.status_code == 404
```
