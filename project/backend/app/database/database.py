# ============================================================
# Standard library
# ============================================================
import os
from typing import Generator

# ============================================================
# Third-party libraries
# ============================================================
from sqlalchemy import create_engine, text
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
# FONCTIONS D'INIT DE LA BASE
# =====================================================

def init_db() -> None:
    """
    Création synchrone des tables à partir de Base.metadata.
    """
    print("Creating tables in the database... ... ...")
    Base.metadata.create_all(bind=engine)
    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    "ALTER TABLE justification_documents "
                    "MODIFY COLUMN fichier_ref LONGTEXT NOT NULL"
                )
            )
        print("Column justification_documents.fichier_ref upgraded to LONGTEXT")
    except Exception as exc:
        print(f"Could not auto-upgrade justification_documents.fichier_ref: {exc}")
    print("Tables created for database")


