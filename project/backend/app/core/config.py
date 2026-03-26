from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv


_ENV_LOADED = False


def load_backend_env() -> None:
    """
    Charge les variables d'environnement locales du backend si elles existent.

    Priorite:
    - variables deja presentes dans l'environnement
    - `.env`
    - `.env.dev`
    - `.env.prod`

    `override=False` garantit qu'un environnement Docker/CI explicite reste
    prioritaire sur les fichiers locaux.
    """
    global _ENV_LOADED
    if _ENV_LOADED:
        return

    backend_dir = Path(__file__).resolve().parents[2]
    candidates = (
        backend_dir / ".env",
        backend_dir / ".env.dev",
        backend_dir / ".env.prod",
    )
    for candidate in candidates:
        if candidate.exists():
            load_dotenv(candidate, override=False)

    _ENV_LOADED = True
