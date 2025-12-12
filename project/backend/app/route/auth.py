# app/route/auth.py
"""
Routes d'authentification CEPREA :
- /auth/register : inscription (étudiant, professeur, secrétariat)
- /auth/login    : login via JWT + infos de redirection
- /auth/me       : profil de l'utilisateur courant
- /auth/logout   : endpoint de logout "stateless" (pour le front)
"""

import re
import unicodedata
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    verify_password,
    get_password_hash,
)
from app.core.deps import get_current_active_user
from app.database.database import get_db
from app.schema.models import User, UserStatusEnum, RoleEnum
from app.schema.schema import UserOut

router = APIRouter()


# =====================================================
# 1. Modèles Pydantic pour l'auth
# =====================================================

class UserRegister(BaseModel):
    """
    Schéma utilisé pour l'inscription d'un utilisateur NON ADMIN.
    Le client fournit :
      - nom
      - prenom
      - date_naissance
      - password
      - role (ETUDIANT, PROFESSEUR, SECRETARIAT)
    """
    nom: str
    prenom: str
    date_naissance: date
    password: str
    role: RoleEnum


class LoginResponse(BaseModel):
    """
    Réponse de login enrichie :
      - token JWT
      - rôle
      - chemin de dashboard recommandé (pour redirection front)
    """
    access_token: str
    token_type: str = "bearer"
    role: RoleEnum
    dashboard_path: str
    matricule: str
    email: str


# =====================================================
# 2. Fonctions utilitaires : normalisation & génération
# =====================================================

def _normalize_nom_for_db(nom: str) -> str:
    """
    Nom stocké en BD : tout en MAJUSCULES.
    """
    assert isinstance(nom, str) and nom.strip(), "nom doit être une chaîne non vide"
    return nom.strip().upper()


def _normalize_prenom_for_db(prenom: str) -> str:
    """
    Prénom stocké en BD : première lettre en majuscule, reste en minuscules.
    """
    assert isinstance(prenom, str) and prenom.strip(), "prenom doit être une chaîne non vide"
    prenom = prenom.strip().lower()
    return prenom[0].upper() + prenom[1:]


def _normalize_for_email_local_part(s: str) -> str:
    """
    Normalise une chaîne pour la partie locale d'un email :
      - supprime les accents
      - met en minuscules
      - supprime les caractères non alphanumériques
    """
    assert isinstance(s, str) and s.strip(), "s doit être une chaîne non vide"
    s = s.strip().lower()
    s = unicodedata.normalize("NFKD", s)
    s = s.encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9]", "", s)
    return s


def _build_ceprea_email(prenom: str, nom: str, role: RoleEnum) -> str:
    """
    Construit l'email institutionnel :

        première lettre du premier prénom
        + premier nom en entier
        (le tout normalisé et en minuscules)
        + @student.ceprea.be | @teacher.ceprea.be | @secretariat.ceprea.be
    """
    assert prenom.strip() and nom.strip(), "prenom et nom doivent être fournis pour l'email"

    first_prenom = prenom.strip().split()[0]
    first_nom = nom.strip().split()[0]

    first_letter = first_prenom[0]
    local_part_raw = (first_letter + first_nom).lower()
    local_part = _normalize_for_email_local_part(local_part_raw)

    if role == RoleEnum.ETUDIANT:
        domain = "student.ceprea.be"
    elif role == RoleEnum.PROFESSEUR:
        domain = "teacher.ceprea.be"
    elif role == RoleEnum.SECRETARIAT:
        domain = "secretariat.ceprea.be"
    else:
        # ADMIN ne passe pas par ce flux
        raise ValueError("Rôle ADMIN non autorisé pour la génération d'email.")

    return f"{local_part}@{domain}"


def _build_matricule(date_naissance: date, role: RoleEnum) -> str:
    """
    Construit le matricule :

      - ETUDIANT   : STUDddmmyy
      - SECRETARIAT: SECRddmmyy
      - PROFESSEUR : PROFddmmyy
    """
    assert isinstance(date_naissance, date), "date_naissance doit être un date"
    ddmmyy = date_naissance.strftime("%d%m%y")

    if role == RoleEnum.ETUDIANT:
        prefix = "STUD"
    elif role == RoleEnum.SECRETARIAT:
        prefix = "SECR"
    elif role == RoleEnum.PROFESSEUR:
        prefix = "PROF"
    else:
        raise ValueError("Rôle ADMIN non autorisé pour la génération de matricule.")

    return f"{prefix}{ddmmyy}"


def _dashboard_path_for_role(role: RoleEnum) -> str:
    """
    Retourne le chemin de dashboard recommandé en fonction du rôle.
    Le front peut l'utiliser pour rediriger après login.
    """
    if role == RoleEnum.ETUDIANT:
        return "/dashboard/student"
    if role == RoleEnum.PROFESSEUR:
        return "/dashboard/professor"
    if role == RoleEnum.SECRETARIAT:
        return "/dashboard/secretariat"
    if role == RoleEnum.ADMIN:
        return "/dashboard/admin"

    # Sécurité : ne devrait jamais arriver
    raise ValueError("Rôle inconnu pour la redirection dashboard.")


# =====================================================
# 3. Endpoint d'inscription
# =====================================================

@router.post("/register", response_model=UserOut, tags=["auth"])
async def register_user(
    payload: UserRegister,
    db: Session = Depends(get_db),
):
    """
    Inscription d'un utilisateur NON ADMIN.

    Règles :
      - Rôle ADMIN interdit ici.
      - On vérifie d'abord si un utilisateur avec les MÊMES entrées
        (nom, prenom, date_naissance, role) n'existe pas déjà.
      - On génère ensuite email + matricule.
      - On vérifie aussi unicité email/matricule.
      - On hash le mot de passe.
      - On enregistre l'utilisateur en status PENDING.
    """
    if payload.role == RoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="L'inscription via cette route n'est pas autorisée pour le rôle ADMIN.",
        )

    # Normalisation pour stockage BD
    nom_db = _normalize_nom_for_db(payload.nom)
    prenom_db = _normalize_prenom_for_db(payload.prenom)

    # 1) Vérification existence "mêmes entrées"
    same_user = (
        db.query(User)
        .filter(
            User.nom == nom_db,
            User.prenom == prenom_db,
            User.date_naissance == payload.date_naissance,
            User.role == payload.role,
        )
        .first()
    )

    if same_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Un utilisateur avec les mêmes nom, prénom, date de naissance "
                "et rôle existe déjà. Si vous pensez à une erreur, contactez le secrétariat."
            ),
        )

    # 2) Génération email & matricule
    email = _build_ceprea_email(payload.prenom, payload.nom, payload.role)
    matricule = _build_matricule(payload.date_naissance, payload.role)

    # 3) Vérification unicité email / matricule
    existing_id = (
        db.query(User)
        .filter((User.email == email) | (User.matricule == matricule))
        .first()
    )
    if existing_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Un utilisateur avec cet email ou ce matricule existe déjà. "
                "Contactez le secrétariat pour régulariser la situation."
            ),
        )

    # 4) Hash du mot de passe
    password_hash = get_password_hash(payload.password)

    # 5) Création de l'utilisateur (statut PENDING)
    user = User(
        matricule=matricule,
        nom=nom_db,
        prenom=prenom_db,
        email=email,
        password_hash=password_hash,
        role=payload.role,
        status=UserStatusEnum.PENDING,
        date_naissance=payload.date_naissance,
    )

    # Sanity checks
    assert user.matricule == matricule
    assert user.email == email
    assert user.nom == nom_db
    assert user.prenom == prenom_db
    assert user.role == payload.role

    db.add(user)
    db.commit()
    db.refresh(user)

    # À ce stade, le front affichera un message du style :
    # "Inscription réussie. Votre compte doit être activé par l'administration,
    #  puis vous pourrez vous connecter avec : email = ..., matricule = ..."

    return user


# =====================================================
# 4. Endpoint de login (avec redirection dashboard)
# =====================================================

@router.post("/login", response_model=LoginResponse, tags=["auth"])
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """
    Endpoint de login :

      - username = email OU matricule
      - vérifie le mot de passe
      - vérifie que le compte est ACTIVE
      - renvoie :
          access_token (JWT),
          role,
          dashboard_path,
          matricule,
          email.

    Côté front :
      - après login réussi, utiliser dashboard_path pour rediriger
        vers le tableau de bord correspondant au rôle.
    """
    identifier = form_data.username

    user = (
        db.query(User)
        .filter((User.email == identifier) | (User.matricule == identifier))
        .first()
    )

    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides.",
        )

    if user.status != UserStatusEnum.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Compte {user.status.value}. Veuillez contacter l'administration.",
        )

    payload = {
        "sub": user.matricule,
        "role": user.role.value,
    }

    access_token = create_access_token(payload)
    dashboard_path = _dashboard_path_for_role(user.role)

    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        dashboard_path=dashboard_path,
        matricule=user.matricule,
        email=user.email,
    )


# =====================================================
# 5. /auth/me : profil du user courant
# =====================================================

@router.get("/me", response_model=UserOut, tags=["auth"])
async def read_me(current_user=Depends(get_current_active_user)):
    """
    Retourne le profil de l'utilisateur actuellement authentifié (et actif).
    """
    return current_user


# =====================================================
# 6. /auth/logout : endpoint de logout "stateless"
# =====================================================

@router.post("/logout", tags=["auth"])
async def logout(
    current_user: User = Depends(get_current_active_user),
):
    """
    Logout "stateless" pour JWT.

    Côté serveur, avec JWT, il n'y a pas de session à détruire.
    Ce endpoint permet simplement au front de :
      - vérifier que le token est encore valide
      - ensuite supprimer le token localement et rediriger vers la page de login.
    """
    assert current_user is not None
    return {"detail": "Déconnexion effectuée côté client. Merci de supprimer le token JWT localement."}