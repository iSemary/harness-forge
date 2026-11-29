from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

from fastapi import Request

DEFAULT_PAGE = 1
DEFAULT_PER_PAGE = 10
MAX_PER_PAGE = 100


@dataclass
class TableListParams:
    page: int = DEFAULT_PAGE
    per_page: int = DEFAULT_PER_PAGE
    return_all: bool = False
    search: str | None = None
    sort_by: str | None = None
    sort_direction: Literal["asc", "desc"] = "desc"
    trashed: Literal["without", "with", "only"] = "without"
    date_from: datetime | None = None
    date_to: datetime | None = None
    filters: dict[str, str] = field(default_factory=dict)


def _parse_date(raw: str | None, end_of_day: bool = False) -> datetime | None:
    if not raw or not raw.strip():
        return None
    s = raw.strip()
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        if len(s) == 10 and end_of_day:
            dt = dt.replace(hour=23, minute=59, second=59, microsecond=999999)
        return dt
    except ValueError:
        return None


def parse_table_list_params(request: Request) -> TableListParams:
    """
    FastAPI dependency mirroring the reference Laravel TableListRequest contract.
    """
    qp = request.query_params

    # Page
    try:
        page = max(1, int(qp.get("page", DEFAULT_PAGE)))
    except ValueError:
        page = DEFAULT_PAGE

    # Per-page & all sentinels (-1, 0, "all", all=1/true)
    raw_per_page = qp.get("per_page")
    raw_all = qp.get("all", "").lower()
    return_all = (
        raw_per_page in ("-1", "0", "all")
        or raw_all in ("1", "true")
    )

    if return_all:
        per_page = -1
    elif raw_per_page is not None:
        try:
            parsed = int(raw_per_page)
            per_page = max(1, min(MAX_PER_PAGE, parsed))
        except ValueError:
            per_page = DEFAULT_PER_PAGE
    else:
        per_page = DEFAULT_PER_PAGE

    search = (qp.get("search") or "").strip()[:255] or None
    sort_by = (qp.get("sort_by") or "").strip()[:100] or None
    raw_dir = (qp.get("sort_direction") or "desc").lower()
    sort_direction: Literal["asc", "desc"] = "asc" if raw_dir == "asc" else "desc"

    raw_trashed = (qp.get("trashed") or "without").lower()
    trashed: Literal["without", "with", "only"] = (
        raw_trashed if raw_trashed in ("without", "with", "only") else "without"
    )

    date_from = _parse_date(qp.get("date_from"), end_of_day=False)
    date_to = _parse_date(qp.get("date_to"), end_of_day=True)

    # Extract arbitrary filter keys (supporting both filters[key]=val, key[]=val, and root key=val; root wins)
    reserved = {
        "page",
        "per_page",
        "all",
        "pagination",
        "search",
        "sort_by",
        "sort_direction",
        "trashed",
        "date_from",
        "date_to",
    }
    multi_map: dict[str, list[str]] = {}
    for k, v in qp.multi_items():
        if not v or not v.strip():
            continue
        clean_k = k.strip()
        if clean_k.startswith("filters[") and clean_k.endswith("]"):
            clean_k = clean_k[8:-1]
        elif clean_k.endswith("[]"):
            clean_k = clean_k[:-2]
        if clean_k and clean_k not in reserved:
            multi_map.setdefault(clean_k, []).append(v.strip())

    filters: dict[str, str] = {k: ",".join(vals) for k, vals in multi_map.items()}

    return TableListParams(
        page=page,
        per_page=per_page,
        return_all=return_all,
        search=search,
        sort_by=sort_by,
        sort_direction=sort_direction,
        trashed=trashed,
        date_from=date_from,
        date_to=date_to,
        filters=filters,
    )
