from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

import app.models
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.security.tenant_context import (
    current_tenant_slug,
    extract_subdomain_from_host,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    # Application startup logic
    yield
    # Application shutdown logic


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-tenant agent execution and orchestration API",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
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


# Root infrastructure probes (unversioned)
@app.get("/health", tags=["Root"])
async def root_liveness():
    return {
        "status": "healthy",
        "service": "harnessforge-backend",
        "version": "0.1.0",
    }


@app.get("/ready", tags=["Root"])
async def root_readiness():
    return {
        "status": "ready",
        "service": "harnessforge-backend",
    }


# Include versioned V1 API router under /apis/v1
app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)
