# ============================================================
# Standard library
# ============================================================
import asyncio
import logging
import os

# ============================================================
# Local config
# ============================================================
from app.core.config import load_backend_env

load_backend_env()

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# ============================================================
# Application routing
# ============================================================
from app.route.route import router as api_router

# ============================================================
# Database
# ============================================================
from app.database.database import init_db
from app.core.auto_absences import auto_absence_loop


# =========================
# CONFIG LOGGING
# =========================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)

# =========================
# CREATION DE L'APP FASTAPI
# =========================

app = FastAPI(
    title="CEPREA API",
    description="Backend FastAPI pour la certification de présence aux cours.",
    version="0.1.0",
)

# =========================
# CORS (React / React Native)
# =========================

origins = [
    "http://localhost:3000",   # React web
    "http://127.0.0.1:3000",
    "http://localhost:5173",   # Vite
    "http://127.0.0.1:5173",
    "http://localhost:19006",  # Expo mobile
    "http://localhost:19000",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

AUTO_INIT_DB = os.getenv("AUTO_INIT_DB", "true").lower() in ("1", "true", "yes")
AUTO_ABSENCE_ENABLED = os.getenv("AUTO_ABSENCE_ENABLED", "true").lower() in ("1", "true", "yes")
AUTO_ABSENCE_INTERVAL_SECONDS = int(os.getenv("AUTO_ABSENCE_INTERVAL_SECONDS", "300"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # en dev tu peux mettre ["*"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================
# INITIALISATION DE LA BDD (DEV uniquement)
# =========================

@app.on_event("startup")
def startup_event():
    """
    Création automatique des tables au lancement en DEV.
    Avec Docker, cela permet d'avoir la DB prête directement.
    En prod, on désactivera cette ligne (à remplacer par Alembic).
    """
    logging.info("Demarrage de l'API CEPREA...")

    if AUTO_INIT_DB:
        try:
            init_db()
            logging.info("Tables SQL creees / verifiees.")
        except Exception as e:
            logging.error(f"Erreur lors de db_init: {e}")
    else:
        logging.info("AUTO_INIT_DB désactivé (migrations attendues).")

    if AUTO_ABSENCE_ENABLED:
        asyncio.create_task(auto_absence_loop(AUTO_ABSENCE_INTERVAL_SECONDS))
        logging.info("Auto-absence activée (intervalle: %ss).", AUTO_ABSENCE_INTERVAL_SECONDS)
    else:
        logging.info("AUTO_ABSENCE désactivé.")

    logging.info("L'API CEPREA est operationnelle !")


# =========================
# INCLUSION DES ROUTES MÉTIERS
# =========================

app.include_router(api_router, prefix="/api")

# =========================
# MIDDLEWARE DE LOGGING
# =========================

@app.middleware("http")
async def log_requests(request: Request, call_next):
    logging.info(f"{request.method} {request.url}")
    response = await call_next(request)
    logging.info(f"{response.status_code} {request.method} {request.url}")
    return response

# =========================
# GESTION GLOBALE DES ERREURS
# =========================

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logging.error(f"Erreur interne sur {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"message": "Une erreur interne est survenue. Veuillez réessayer plus tard."},
    )

# =========================
# ENDPOINT DE BASE
# =========================

@app.get("/", tags=["system"])
async def root():
    return {"message": "CEPREA backend is running", "docs": "/docs"}

# =========================
# UVICORN EN MODE LOCAL
# =========================
# Ce bloc n'est pas utilisé dans Docker.
# =========================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )
