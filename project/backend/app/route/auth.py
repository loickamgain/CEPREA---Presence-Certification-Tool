# app/route/auth.py
"""
Routes d'authentification CEPREA :
- /auth/register : inscription (étudiant, professeur, secrétariat)
- /auth/login    : login via JWT + infos de redirection
- /auth/me       : profil de l'utilisateur courant
- /auth/logout   : endpoint de logout "stateless" (pour le front)
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.exc import DataError, IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional

from app.core.security import (
    create_access_token,
    verify_password,
    get_password_hash,
)
from app.core.deps import get_current_active_user
from app.core.security import get_current_user
from app.database.database import get_db
from app.schema.models import Message, RoleEnum, User, UserStatusEnum, utcnow
from app.schema.schema import UserOut, UserRegister, UserPhotoUpdate
from app.core.identity import (
    normalize_nom_for_db,
    normalize_prenom_for_db,
    build_ceprea_email,
    build_matricule,
)


router = APIRouter()
MAX_PHOTO_URL_LENGTH = 60000


# =====================================================
# 1. Modèles Pydantic pour l'auth
# =====================================================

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
    status: UserStatusEnum


def _notify_role_users(
    *,
    db: Session,
    role: RoleEnum,
    message_type: str,
    title: str,
    body: str,
    metadata: Optional[dict] = None,
    sender_matricule: Optional[str] = None,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(role, RoleEnum)
    assert isinstance(message_type, str) and message_type.strip()
    assert isinstance(title, str) and title.strip()
    assert isinstance(body, str) and body.strip()
    recipients = db.query(User).filter(User.role == role).all()
    if not recipients:
        return
    for user in recipients:
        msg = Message(
            recipient_matricule=user.matricule,
            sender_matricule=sender_matricule,
            message_type=message_type,
            title=title,
            body=body,
            metadata_=metadata or None,
            created_at=utcnow(),
        )
        db.add(msg)


def _format_dt(dt: Optional[datetime]) -> str:
    if not dt:
        return "-"
    try:
        return dt.isoformat(timespec="minutes")
    except TypeError:
        return dt.isoformat()


# =====================================================
# 2. Fonctions utilitaires : normalisation & génération
# =====================================================

def _dashboard_path_for_role(role: RoleEnum) -> str:
    """
    Retourne le chemin de dashboard recommandé en fonction du rôle.
    Le front peut l'utiliser pour rediriger après login.
    """
    if role == RoleEnum.ETUDIANT:
        return "/student"
    if role == RoleEnum.PROFESSEUR:
        return "/professor"
    if role == RoleEnum.SECRETARIAT:
        return "/secretariat"
    if role == RoleEnum.ADMIN:
        return "/admin/overview"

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
    
    if len(payload.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Mot de passe trop court (min 8).",
        )

    # Normalisation pour stockage BD
    nom_db = normalize_nom_for_db(payload.nom)
    prenom_db = normalize_prenom_for_db(payload.prenom)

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

    # 2) Génération base email & matricule
    base_email = build_ceprea_email(payload.prenom, payload.nom, payload.role)   # ex: lkamgain@student.ceprea.be
    base_matricule = build_matricule(payload.date_naissance, payload.role)      # ex: STUD180302

    # Sanity checks sur les bases
    assert isinstance(base_email, str) and "@" in base_email and base_email == base_email.lower()
    assert isinstance(base_matricule, str) and base_matricule.isupper()
    assert payload.role in {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}

    local, domain = base_email.split("@", 1)
    assert local and domain and "." in domain

    # 3) Hash du mot de passe (une seule fois)
    password_hash = get_password_hash(payload.password)
    assert isinstance(password_hash, str) and len(password_hash) > 20

    # 4) Création robuste avec suffixes
    max_tries = 200
    for attempt in range(1, max_tries + 1):
        if attempt == 1:
            email_candidate = base_email
            matricule_candidate = base_matricule
        else:
            email_candidate = f"{local}{attempt}@{domain}"
            matricule_candidate = f"{base_matricule}-{attempt}"

        email_candidate = email_candidate.lower()

        assert email_candidate == email_candidate.lower()
        assert matricule_candidate.startswith(base_matricule)
        assert len(matricule_candidate) <= 30

        exists = (
            db.query(User)
            .filter(
                (User.email == email_candidate)
                | (User.matricule == matricule_candidate)
            )
            .first()
        )
        if exists:
            continue

        user = User(
            matricule=matricule_candidate,
            nom=nom_db,
            prenom=prenom_db,
            email=email_candidate,
            password_hash=password_hash,
            role=payload.role,
            status=UserStatusEnum.PENDING,
            date_naissance=payload.date_naissance,
        )
        # Sanity checks objet User avant INSERT
        assert user.nom == nom_db
        assert user.prenom == prenom_db
        assert user.email == email_candidate
        assert user.matricule == matricule_candidate
        assert user.role == payload.role
        assert user.status == UserStatusEnum.PENDING
        assert user.date_naissance == payload.date_naissance

        try:
            db.add(user)
            db.flush()   # force INSERT -> détecte collisions uniques
            db.commit()
            db.refresh(user)

            # Sanity checks post-insert
            assert user.matricule == matricule_candidate
            assert user.email == email_candidate
            assert user.created_at is not None
            assert user.updated_at is not None

            full_name = f"{user.prenom} {user.nom}"
            request_date = _format_dt(user.created_at)
            admin_body = (
                "Nouvelle demande d’inscription à la plateforme\n\n"
                "Expéditeur : Système CEPREA\n\n"
                "Une nouvelle demande d’inscription à la plateforme CEPREA a été soumise.\n\n"
                f"Nom : {full_name}\n"
                f"Matricule : {user.matricule}\n"
                f"Rôle demandé : {user.role.value}\n"
                f"Email : {user.email}\n"
                f"Date de la demande : {request_date}\n\n"
                "Merci de vérifier les informations du demandeur et de mettre à jour le statut du compte.\n\n"
                "Activer le compte\n"
                "Refuser le compte\n\n"
                "Cette action déterminera l’accès de l’utilisateur à la plateforme.\n\n"
                "Action : Consulter le profil et traiter la demande\n"
                f"Lien : /admin/users/{user.matricule}"
            )

            _notify_role_users(
                db=db,
                role=RoleEnum.ADMIN,
                message_type="ACCOUNT_REQUEST_PENDING_ADMIN_ACTION",
                title="Nouvelle demande d’inscription à CEPREA",
                body=admin_body,
                metadata={
                    "user_matricule": user.matricule,
                    "role": user.role.value,
                    "status": user.status.value,
                    "email": user.email,
                    "requested_at": request_date,
                    "cta_label": "Consulter le profil et traiter la demande",
                    "cta_link": f"/admin/users/{user.matricule}",
                },
                sender_matricule=None,
            )

            try:
                db.commit()
            except Exception:
                db.rollback()

            return user

        except IntegrityError:
            db.rollback()
            continue

    raise HTTPException(
        status_code=500,
        detail="Impossible de générer un email/matricule unique après plusieurs tentatives. Contactez le secrétariat.",
    )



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
      - refuse REFUSED / SUSPENDED (PENDING autorisé)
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
    identifier = form_data.username.strip()
    identifier_lower = identifier.lower()

    user = (
        db.query(User)
        .filter(
            (func.lower(User.email) == identifier_lower)
            | (User.matricule == identifier.upper())
        )
        .first()
    )


    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides.",
        )

    if user.status in {UserStatusEnum.REFUSED, UserStatusEnum.SUSPENDED}:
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
        status=user.status,
    )


# =====================================================
# 5. /auth/me : profil du user courant
# =====================================================

@router.get("/me", response_model=UserOut, tags=["auth"])
async def read_me(current_user=Depends(get_current_user)):
    """
    Retourne le profil de l'utilisateur actuellement authentifié (quel que soit le statut).
    """
    return current_user


# =====================================================
# 5bis. /auth/me/photo : mise à jour photo de profil
# =====================================================

@router.patch("/me/photo", response_model=UserOut, tags=["auth"])
async def update_my_photo(
    payload: UserPhotoUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Met à jour la photo de profil pour l'utilisateur courant.
    """
    if payload.photo_url is not None:
        normalized = payload.photo_url.strip() or None

        if normalized and normalized.startswith("data:") and len(normalized) > MAX_PHOTO_URL_LENGTH:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Photo trop volumineuse. Réduisez la taille/qualité de l'image puis réessayez."
                ),
            )

        current_user.photo_url = normalized
        try:
            db.commit()
            db.refresh(current_user)
        except DataError:
            db.rollback()
            raise HTTPException(
                status_code=400,
                detail=(
                    "Photo trop volumineuse pour le stockage actuel. "
                    "Réduisez la taille/qualité de l'image puis réessayez."
                ),
            )
        except SQLAlchemyError:
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail="Impossible de mettre à jour la photo pour le moment.",
            )

    return current_user


# =====================================================
# 6. /auth/logout : endpoint de logout "stateless"
# =====================================================

@router.post("/logout", tags=["auth"])
async def logout(
    current_user: User = Depends(get_current_user),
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
