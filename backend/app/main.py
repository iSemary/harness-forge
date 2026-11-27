from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

import app.models  # noqa: F401
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.response import api_error
from app.security.tenant_context import (
    current_tenant_slug,
    extract_subdomain_from_host,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    yield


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
    return api_error(
        message=str(exc.detail) if exc.detail else "Request failed",
        status_code=exc.status_code,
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
        errors=_format_validation_errors(exc),
    )


@app.exception_handler(ValidationError)
async def pydantic_validation_exception_handler(request: Request, exc: ValidationError):
    return api_error(
        message="Validation failed",
        status_code=422,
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
    slug = (
        extract_subdomain_from_host(host)
        or request.headers.get("x-tenant-slug")
        or request.cookies.get("hf_tenant_slug")
    )

    token = current_tenant_slug.set(slug)
    request.state.tenant_slug = slug

    try:
        response = await call_next(request)
        if slug:
            response.headers["X-Tenant-Slug"] = slug
        return response
    finally:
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
