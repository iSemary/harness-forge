from enum import Enum
from typing import Any, Generic, TypeVar

from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

T = TypeVar("T")


class ErrorCode(str, Enum):
    """Standardized API error codes returned in every error response."""

    NOT_FOUND = "not_found"
    VALIDATION_ERROR = "validation_error"
    UNAUTHORIZED = "unauthorized"
    FORBIDDEN = "forbidden"
    BAD_REQUEST = "bad_request"
    CONFLICT = "conflict"
    UNPROCESSABLE_ENTITY = "unprocessable_entity"
    INTERNAL_SERVER_ERROR = "internal_server_error"
    RATE_LIMITED = "rate_limited"


class ApiError(BaseModel):
    """Structured error payload included in ErrorApiResponse."""

    code: ErrorCode
    message: str
    field: str | None = None
    details: Any = None

    model_config = ConfigDict(from_attributes=True)


class PaginationMeta(BaseModel):
    current_page: int
    last_page: int
    per_page: int
    total: int


class BaseApiResponse(BaseModel):
    """Solid base response all API responses inherit from.

    Every success and error envelope shares `status` and `message`.
    """

    status: str = "success"
    message: str = ""

    model_config = ConfigDict(from_attributes=True)


class ApiResponse(BaseApiResponse, Generic[T]):
    """Standard success response carrying a single data payload."""

    data: T | None = None


class PaginatedApiResponse(BaseApiResponse, Generic[T]):
    """Standard paginated success response carrying a list and pagination meta."""

    data: list[T]
    meta: PaginationMeta


class ErrorApiResponse(BaseApiResponse):
    """Standard error response carrying a structured ApiError."""

    status: str = "error"
    data: None = None
    message: str
    error: ApiError


def api_success(
    data: Any = None,
    message: str = "",
    status_code: int = 200,
) -> dict[str, Any] | JSONResponse:
    """Build a success envelope.

    Args:
        data: Payload to return (already serialized by the caller).
        message: Optional human-readable message.
        status_code: HTTP status code (defaults to 200).

    Returns:
        A dict for 200 responses (FastAPI serializes automatically) or a
        JSONResponse for non-200 success codes.
    """
    payload = {
        "status": "success",
        "data": data,
        "message": message,
    }
    if status_code != 200:
        return JSONResponse(status_code=status_code, content=payload)
    return payload


def api_created(
    data: Any = None,
    message: str = "Created successfully",
) -> dict[str, Any] | JSONResponse:
    """Build a 201 Created success envelope."""
    return api_success(data=data, message=message, status_code=201)


def api_paginated(
    items: list[Any],
    total: int,
    page: int,
    per_page: int,
    message: str = "",
) -> dict[str, Any]:
    """Build a paginated success envelope.

    Args:
        items: Serialized list of items for the current page.
        total: Total number of matching records.
        page: Current 1-based page number.
        per_page: Page size.
        message: Optional human-readable message.

    Returns:
        A dict with status, data, message, and meta.
    """
    if per_page <= 0:
        effective_per_page = len(items)
        last_page = 1
        current_page = 1
    else:
        effective_per_page = per_page
        last_page = max(1, (total + per_page - 1) // per_page)
        current_page = max(1, page)

    return {
        "status": "success",
        "data": items,
        "message": message,
        "meta": {
            "current_page": current_page,
            "last_page": last_page,
            "per_page": effective_per_page,
            "total": total,
        },
    }


def api_error(
    message: str = "Operation failed",
    status_code: int = 500,
    code: ErrorCode = ErrorCode.INTERNAL_SERVER_ERROR,
    errors: Any = None,
    field: str | None = None,
    details: Any = None,
) -> JSONResponse:
    """Build a standardized error envelope.

    Args:
        message: Human-readable error message.
        status_code: HTTP status code.
        code: Machine-readable ErrorCode.
        errors: Legacy alias for details (kept for backward compatibility).
        field: Optional field name the error relates to.
        details: Optional additional error details.

    Returns:
        A JSONResponse with status, data (null), message, and a structured
        error object containing code, message, field, and details.
    """
    resolved_details = details if details is not None else errors
    content: dict[str, object] = {
        "status": "error",
        "data": None,
        "message": message,
        "error": {
            "code": code.value,
            "message": message,
            "field": field,
            "details": resolved_details,
        },
    }
    # Top-level "errors" is part of the error envelope: the frontend
    # (src/lib/error-copy.ts) and the test suite read field errors from
    # body["errors"], not from error.details.
    if resolved_details is not None:
        content["errors"] = resolved_details
    return JSONResponse(status_code=status_code, content=content)
