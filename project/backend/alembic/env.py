from __future__ import annotations

from logging.config import fileConfig
import os

from sqlalchemy import engine_from_config, pool
from alembic import context

from app.core.config import load_backend_env
from app.schema.models import Base  # modèles avec Base = declarative_base()

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

load_backend_env()


def get_url() -> str:
    # Reprend la convention d'env vars
    db_user = os.getenv("DB_USER", "ceprea_user")
    db_password = os.getenv("DB_PASSWORD", "ceprea_pass")
    db_host = os.getenv("DB_HOST", "db")
    db_port = int(os.getenv("DB_PORT", "3306"))
    db_name = os.getenv("DB_NAME", "ceprea")
    return f"mysql+mysqldb://{db_user}:{db_password}@{db_host}:{db_port}/{db_name}"


def run_migrations_online() -> None:
    configuration = config.get_section(config.config_ini_section)
    if configuration is None:
        raise RuntimeError(
            f"Missing Alembic config section: {config.config_ini_section!r}"
        )

    configuration["sqlalchemy.url"] = get_url()

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        future=True,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,      # détecte changements de types
            compare_server_default=True,
        )

        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()
