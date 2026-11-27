from contextlib import asynccontextmanager
from typing import AsyncGenerator
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models
from app.core.config import settings
from app.core.exceptions import TenantHTTPException
from app.security.tenant_context import (
    extract_subdomain_from_host,
    current_tenant_slug,
)
from app.api.v1.api import api_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    # Application startup logic
    yield
    # Application shutdown logic


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-tenant agent execution and orchestration API",
    version="0.1.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

# CORS configuration supporting wildcard test subdomains
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://([a-zA-Z0-9-]+\.)?harness-forge\.test(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def tenant_context_middleware(request: Request, call_next):
    """
    Inspect incoming Host / X-Forwarded-Host header and attach tenant slug to request state.
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    slug = extract_subdomain_from_host(host)

    token = current_tenant_slug.set(slug)
    request.state.tenant_slug = slug

    try:
        response = await call_next(request)
        if slug:
            response.headers["X-Tenant-Slug"] = slug
        return response
    finally:
        current_tenant_slug.reset(token)


@app.get("/api/health", tags=["Root"])
async def root_health():
    return {
        "status": "healthy",
        "service": "harnessforge-backend",
        "version": "0.1.0",
    }


# Include V1 API router
app.include_router(api_router, prefix=settings.API_V1_STR)
