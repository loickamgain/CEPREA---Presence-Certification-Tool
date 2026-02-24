# app/route/route.py
"""
Router global qui agrège toutes les routes métier de l'API CEPREA.
"""

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter

# ============================================================
# Application routing
# ============================================================
from .admin import router as admin_router
from .auth import router as auth_router
from .messages import router as messages_router
from .professor import router as professor_router
from .secretariat import router as secretariat_router
from .student import router as student_router


router = APIRouter()

# Auth (login / me)
router.include_router(auth_router, prefix="/auth", tags=["auth"])

# Messages (boîte de réception)
router.include_router(messages_router, prefix="/messages", tags=["messages"])

# Étudiant
router.include_router(student_router, prefix="/student", tags=["student"])

# Professeur
router.include_router(professor_router, prefix="/professor", tags=["professor"])

# Secrétariat
router.include_router(secretariat_router, prefix="/secretariat", tags=["secretariat"])

# Administrateur
router.include_router(admin_router, prefix="/admin", tags=["admin"])
