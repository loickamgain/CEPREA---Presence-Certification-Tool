# app/route/auth.py

from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database.database import get_db
from app.schema.models import User, UserStatusEnum, RoleEnum
from app.schema.schema import UserOut
from app.core.security import (
    verify_password,
    create_access_token,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    get_current_active_user,
)

router = APIRouter(prefix="/auth", tags=["auth"])


# ============================================================
# SCHÉMAS Pydantic AUTH
# ============================================================

class Token(BaseModel):
    """
    Réponse renvoyée après un login réussi.

    - access_token : le JWT à stocker côté client
    - token_type   : "bearer"
    - role         : rôle de l'utilisateur (ETUDIANT / PROFESSEUR / SECRETARIAT / ADMIN)
    - redirect_path: chemin que le frontend pourra utiliser pour rediriger
    """
    access_token: str
    token_type: str
    role: RoleEnum
    redirect_path: str


# ============================================================
# FONCTIONS MÉTIER : AUTH
# ============================================================

def get_redirect_path_for_role(role: RoleEnum) -> str:
    """
    Détermine la route frontend de redirection en fonction du rôle.
    Ici on fixe une convention, à adapter côté React/React Native.

    Exemple :
      - ETUDIANT    -> "/dashboard/student"
      - PROFESSEUR  -> "/dashboard/teacher"
      - SECRETARIAT -> "/dashboard/secretary"
      - ADMIN       -> "/dashboard/admin"
    """
    assert isinstance(role, RoleEnum), "role doit être une instance de RoleEnum"

    mapping = {
        RoleEnum.ETUDIANT: "/dashboard/student",
        RoleEnum.PROFESSEUR: "/dashboard/teacher",
        RoleEnum.SECRETARIAT: "/dashboard/secretary",
        RoleEnum.ADMIN: "/dashboard/admin",
    }
    redirect_path = mapping.get(role)
    assert redirect_path is not None, "chaque rôle doit avoir un chemin de redirection défini"
    return redirect_path


# ============================================================
# ROUTES
# ============================================================

@router.post("/login", response_model=Token)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """
    Login avec email (username) + mot de passe.

    Entrée (via formulaire OAuth2 standard) :
      - username : email CEPREA (ex: lkamgain@student.ceprea.be)
      - password : mot de passe choisi à l'inscription

    Sortie :
      - access_token (JWT à envoyer dans Authorization: Bearer <token>)
      - token_type  ("bearer")
      - role        (pour savoir quel type de dashboard afficher)
      - redirect_path (chemin de redirection conseillé au frontend)
    """
    # 1) Normaliser l'email (toujours en minuscules en BD)
    username_norm = form_data.username.strip().lower()
    assert username_norm, "l'email (username) ne doit pas être vide"

    # 2) Rechercher l'utilisateur par email
    user = db.query(User).filter(User.email == username_norm).first()
    if not user:
        # Ne pas préciser si c'est l'email ou le mot de passe => sécurité
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 3) Vérifier le mot de passe
    if not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 4) Vérifier que le compte est ACTIVE
    if user.status != UserStatusEnum.ACTIVE:
        # On indique que le compte existe mais n'est pas encore utilisable
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Compte non actif (en attente de validation ou refusé).",
        )

    # 5) Construire le contenu du token (payload)
    #    On met au minimum :
    #      - sub : le matricule (identifiant principal)
    #      - role: le rôle (facultatif mais pratique)
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={
            "sub": user.matricule,
            "role": user.role.value,
        },
        expires_delta=access_token_expires,
    )

    # 6) Calculer la route de redirection en fonction du rôle
    redirect_path = get_redirect_path_for_role(user.role)

    # 7) Retourner le token + infos de contexte
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        redirect_path=redirect_path,
    )


@router.get("/me", response_model=UserOut)
def read_users_me(
    current_user: User = Depends(get_current_active_user),
):
    """
    Retourne l'utilisateur actuellement connecté (et actif).

    Utilisation :
      - pour précharger le profil sur le frontend
      - pour vérifier le rôle sans relire le token manuellement côté client
    """
    assert current_user.status == UserStatusEnum.ACTIVE, "get_current_active_user garantit un user actif"
    return current_user
