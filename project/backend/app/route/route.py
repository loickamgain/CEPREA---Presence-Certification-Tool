# app/route/route.py
from fastapi import APIRouter

from .users import router as users_router
from .ues import router as ues_router
from .locations import router as locations_router
from .sessions import router as sessions_router
from .session_codes import router as session_codes_router
from .presences import router as presences_router
from .justifications import router as justifications_router
from .reports import router as reports_router

router = APIRouter()

# Chaque sous-router a déjà son prefix (ex: "/users", "/ues", etc.)
router.include_router(users_router)
router.include_router(ues_router)
router.include_router(locations_router)
router.include_router(sessions_router)
router.include_router(session_codes_router)
router.include_router(presences_router)
router.include_router(justifications_router)
router.include_router(reports_router)
