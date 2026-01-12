# app/core/deps.py
"""
Dépendances réutilisables pour la gestion des rôles et du statut utilisateur.
"""
# ============================================================
# Third-party libraries
# ============================================================
from fastapi import Depends, HTTPException, status

# ============================================================
# Application core
# ============================================================
from app.core.security import get_current_user

# ============================================================
# Application models
# ============================================================
from app.schema.models import (
    RoleEnum,
    User,
    UserStatusEnum,
)


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """
    Vérifie que l'utilisateur est dans le statut ACTIVE.
    """
    if current_user.status != UserStatusEnum.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Compte {current_user.status.value}. Veuillez contacter l'administration.",
        )
    return current_user


def require_role(*roles: RoleEnum):
    """
    Fabrique une dépendance qui impose l'un des rôles fournis.

    Exemple d'utilisation :

        @router.get(..., dependencies=[Depends(require_role(RoleEnum.ADMIN))])
        async def endpoint(...):
            ...

    Invariant :
      - au moins un rôle doit être fourni.
    """
    if not roles:
        raise ValueError("Au moins un rôle doit être fourni à require_role")


    async def _role_dep(
        current_user: User = Depends(get_current_active_user),
    ) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé pour ce rôle.",
            )
        return current_user

    return _role_dep


# Raccourcis lisibles

async def require_student(
    current_user: User = Depends(require_role(RoleEnum.ETUDIANT)),
) -> User:
    """
    Dépendance à utiliser sur les routes réservées aux étudiants.
    """
    return current_user


async def require_professor(
    current_user: User = Depends(require_role(RoleEnum.PROFESSEUR)),
) -> User:
    """
    Dépendance à utiliser sur les routes réservées aux professeurs.
    """
    return current_user


async def require_secretariat(
    current_user: User = Depends(require_role(RoleEnum.SECRETARIAT)),
) -> User:
    """
    Dépendance à utiliser sur les routes réservées au secrétariat.
    """
    return current_user


async def require_admin(
    current_user: User = Depends(require_role(RoleEnum.ADMIN)),
) -> User:
    """
    Dépendance à utiliser sur les routes réservées aux administrateurs.
    """
    return current_user
