"""Authentication endpoints (``/apis/v1/auth``).

Split from the former single ``auth.py`` module by flow; the assembled
``router`` below is identical to the original: same paths, methods,
dependencies and permissions. ``router.py`` still mounts ``auth.router``
at ``/auth`` unchanged, so no import change was needed there.
"""

from fastapi import APIRouter

from .login import router as login_router
from .me import router as me_router
from .oauth import router as oauth_router
from .recovery import router as recovery_router

router = APIRouter()
router.include_router(login_router)
router.include_router(recovery_router)
router.include_router(me_router)
router.include_router(oauth_router)

__all__ = ["router"]
