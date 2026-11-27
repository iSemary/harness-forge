from typing import Any, Generic, TypeVar

from fastapi.responses import JSONResponse
from pydantic import BaseModel

T = TypeVar("T")


class PaginationMeta(BaseModel):
    current_page: int
    last_page: int
    per_page: int
    total: int


class ApiResponse(BaseModel, Generic[T]):
    status: str = "success"
    data: T | None = None
    message: str = ""


class PaginatedResponse(BaseModel, Generic[T]):
    status: str = "success"
    data: list[T]
    message: str = ""
    meta: PaginationMeta


def api_success(
    data: Any = None,
    message: str = "",
    status_code: int = 200,
) -> dict[str, Any] | JSONResponse:
    payload = {
        "status": "success",
        "data": data,
        "message": message,
    }
    if status_code != 200:
        return JSONResponse(status_code=status_code, content=payload)
    return payload


def api_paginated(
    items: list[Any],
    total: int,
    page: int,
    per_page: int,
    message: str = "",
) -> dict[str, Any]:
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
    errors: Any = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "error",
            "data": None,
            "message": message,
            "errors": errors,
        },
    )
