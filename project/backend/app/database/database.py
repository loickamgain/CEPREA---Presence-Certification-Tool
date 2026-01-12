# ============================================================
# Standard library
# ============================================================
import os
from typing import AsyncGenerator, Generator

# ============================================================
# Third-party libraries
# ============================================================
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import sessionmaker

# ============================================================
# Application models
# ============================================================
from app.schema.models import Base


# =====================================================
# CONFIGURATION DES URLS DE CONNEXION
# =====================================================

# On lit les infos dans l'environnement (Docker ou local)
DB_USER = os.getenv("DB_USER", "ceprea_user")
DB_PASSWORD = os.getenv("DB_PASSWORD", "ceprea_pass")

# En Docker, le host = "db" (nom du service MySQL dans docker-compose)
# En local, mettre DB_HOST=localhost dans un fichier .env
DB_HOST = os.getenv("DB_HOST", "db")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_NAME = os.getenv("DB_NAME", "ceprea")

# URL synchrone : driver mysqlclient = "mysqldb"
DATABASE_URL_SYNC = (
    f"mysql+mysqldb://{DB_USER}:{DB_PASSWORD}"
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
)

# URL asynchrone : driver aiomysql
DATABASE_URL_ASYNC = (
    f"mysql+aiomysql://{DB_USER}:{DB_PASSWORD}"
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
)


# =====================================================
# MOTEUR & SESSION SYNCHRONE
# =====================================================

engine = create_engine(
    DATABASE_URL_SYNC,
    echo=False,          # passe à True pour voir le SQL dans la console
    future=True,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def get_db() -> Generator:
    """
    Dépendance FastAPI (ou usage direct) pour obtenir une session SQLAlchemy synchrone.
    Utilisable dans des routes sync ou dans des scripts.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# =====================================================
# MOTEUR & SESSION ASYNCHRONE
# =====================================================

async_engine = create_async_engine(
    DATABASE_URL_ASYNC,
    echo=False,
    future=True,
    pool_pre_ping=True,
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=AsyncSession,
)


async def get_async_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Dépendance FastAPI pour obtenir une session asynchrone.
    À utiliser dans des endpoints `async def` avec `Depends`.
    """
    async with AsyncSessionLocal() as session:
        yield session


# =====================================================
# FONCTIONS D'INIT DE LA BASE
# =====================================================

def init_db() -> None:
    """
    Création synchrone des tables à partir de Base.metadata.
    """
    print("Creating tables in the database... ... ...")
    Base.metadata.create_all(bind=engine)
    print("Tables created for database")


async def init_db_async() -> None:
    """
    Création asynchrone des tables avec async_engine.
    """
    async with async_engine.begin() as conn:
        print("Creating tables in the database... ... ...")
        await conn.run_sync(Base.metadata.create_all)
        print("Tables created for database")
