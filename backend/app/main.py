from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

import app.models  # noqa: F401
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.response import ErrorCode, api_error
from app.security.tenant_context import (
    current_request_meta,
    current_tenant_slug,
    extract_subdomain_from_host,
    is_landlord_host,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    try:
        from app.core.database import UtilitiesSessionLocal
        from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
        from app.modules.localization.service import LocalizationService
        from app.modules.models.service import AIModelService
        async with UtilitiesSessionLocal() as session:
            await LocalizationService.ensure_seeded(session)
            await AIModelService.ensure_default_models_seeded(session)
            await ConnectorCatalogService.ensure_default_connectors_seeded(session)
    except Exception:
        pass
    yield
    try:
        from app.workers.tasks import close_redis_pool
        await close_redis_pool()
    except Exception:
        pass


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-tenant agent execution and orchestration API",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://([a-zA-Z0-9-]+\.)?harness-forge\.test(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    code_by_status = {
        400: ErrorCode.BAD_REQUEST,
        401: ErrorCode.UNAUTHORIZED,
        403: ErrorCode.FORBIDDEN,
        404: ErrorCode.NOT_FOUND,
        409: ErrorCode.CONFLICT,
        422: ErrorCode.UNPROCESSABLE_ENTITY,
        429: ErrorCode.RATE_LIMITED,
    }
    return api_error(
        message=str(exc.detail) if exc.detail else "Request failed",
        status_code=exc.status_code,
        code=code_by_status.get(exc.status_code, ErrorCode.INTERNAL_SERVER_ERROR),
        errors=None,
    )


def _format_validation_errors(exc: RequestValidationError | ValidationError) -> dict[str, list[str]]:
    field_errors: dict[str, list[str]] = {}
    for err in exc.errors():
        loc = [str(part) for part in err.get("loc", []) if part not in ("body", "query", "path")]
        key = ".".join(loc) if loc else "non_field_errors"
        field_errors.setdefault(key, []).append(err.get("msg", "Invalid value"))
    return field_errors


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return api_error(
        message="Validation failed",
        status_code=422,
        code=ErrorCode.VALIDATION_ERROR,
        errors=_format_validation_errors(exc),
    )


@app.exception_handler(ValidationError)
async def pydantic_validation_exception_handler(request: Request, exc: ValidationError):
    return api_error(
        message="Validation failed",
        status_code=422,
        code=ErrorCode.VALIDATION_ERROR,
        errors=_format_validation_errors(exc),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return api_error(
        message=str(exc) if settings.DEBUG else "Something went wrong!",
        status_code=500,
        errors=None,
    )


@app.middleware("http")
async def tenant_context_middleware(request: Request, call_next):
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    if is_landlord_host(host):
        slug = None
    else:
        slug = (
            extract_subdomain_from_host(host)
            or request.headers.get("x-tenant-slug")
            or request.cookies.get("hf_tenant_slug")
        )

    # Extract request metadata for activity logging
    client_ip = None
    xff = request.headers.get("x-forwarded-for")
    if xff:
        client_ip = xff.split(",")[0].strip()
    elif request.headers.get("x-real-ip"):
        client_ip = request.headers.get("x-real-ip", "").strip()
    elif request.client:
        client_ip = request.client.host

    user_agent = request.headers.get("user-agent")
    request_url = str(request.url)

    req_meta = {
        "ip_address": client_ip,
        "user_agent": user_agent,
        "url": request_url,
    }

    token = current_tenant_slug.set(slug)
    meta_token = current_request_meta.set(req_meta)
    request.state.tenant_slug = slug
    request.state.request_meta = req_meta

    try:
        response = await call_next(request)
        if slug:
            response.headers["X-Tenant-Slug"] = slug
        return response
    finally:
        current_request_meta.reset(meta_token)
        current_tenant_slug.reset(token)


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


app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)
