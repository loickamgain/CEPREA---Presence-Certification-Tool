# app/route/admin.py
"""
Routes liées au rôle ADMIN dans CEPREA.

Fonctionnalités offertes à l'administrateur :
  - Créer manuellement des utilisateurs de tout type :
        * ETUDIANT    → email @student.ceprea.be + matricule STUDddmmyy (+ suffixe si collision)
        * PROFESSEUR  → email @teacher.ceprea.be + matricule PROFddmmyy (+ suffixe si collision)
        * SECRETARIAT → email @secretariat.ceprea.be + matricule SECRddmmyy (+ suffixe si collision)
        * ADMIN       → email/matricule fournis manuellement
  - Consulter la liste des utilisateurs (avec filtres).
  - Consulter le détail d'un utilisateur.
  - Modifier certaines informations d'un utilisateur (nom, prénom, mot de passe, statut).
  - Gérer le statut d'un utilisateur (PENDING, ACTIVE, REFUSED, SUSPENDED).
  - Supprimer un utilisateur.
  - Consulter une vue d'ensemble des statistiques globales du système.

Toutes les routes sont protégées par require_admin.

Règles métier (version "immuable") :
  - Un utilisateur NE PEUT PAS changer de rôle.
  - Email et matricule sont immuables après création.
  - (Recommandé) date_naissance immuable car le matricule est dérivé de ddmmyy pour les rôles institutionnels.
  - Collisions email/matricule à la création : gérées via suffixes + retry IntegrityError.
"""

from __future__ import annotations

# ============================================================
# Standard library
# ============================================================
from datetime import date
from typing import Dict, List, Optional, Tuple

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

# ============================================================
# Application core
# ============================================================
from app.core.deps import require_admin
from app.core.security import get_password_hash
from app.core.identity import (
    normalize_nom_for_db,
    normalize_prenom_for_db,
    build_ceprea_email,
    build_matricule,
)

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Models
# ============================================================
from app.schema.models import (
    Message,
    Presence,
    Report,
    RoleEnum,
    Session as SessionModel,
    UE,
    User,
    UserStatusEnum,
    utcnow,
)

# ============================================================
# Schemas (Pydantic)
# ============================================================
from app.schema.schema import (
    AdminCreateUserRequest,
    AdminOverviewStats,
    AdminStatusUpdate,
    AdminUpdateUserRequest,
    UserOut,
)

router = APIRouter()

# ============================================================
# Helpers : normalisation
# ============================================================

INSTITUTIONAL_ROLES = {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}


def _send_welcome_message(db: Session, user: User) -> None:
    assert isinstance(db, Session)
    assert isinstance(user, User)
    assert isinstance(user.matricule, str) and user.matricule.strip()
    assert isinstance(user.status, UserStatusEnum)
    msg = Message(
        recipient_matricule=user.matricule,
        sender_matricule=None,
        message_type="WELCOME_ACCOUNT_ACTIVATED",
        title="Votre compte CEPREA est activé",
        body=(
            "Expéditeur : Système CEPREA\n\n"
            "Bienvenue sur CEPREA – Certification de Présences aux Cours.\n\n"
            "Votre compte a été activé avec succès. Vous pouvez désormais accéder "
            "à la plateforme et utiliser les services correspondant à votre rôle.\n\n"
            "Nous vous invitons à compléter votre profil et à consulter votre tableau "
            "de bord pour commencer.\n\n"
            "Bonne utilisation de la plateforme."
        ),
        metadata_={"status": user.status.value},
        created_at=utcnow(),
    )
    db.add(msg)


def _extract_first_nom_prenom(nom: str, prenom: str) -> Tuple[str, str]:
    """
    Extrait :
      - le premier nom de famille (si espaces composés, on prend la première partie)
      - le premier prénom (si plusieurs prénoms, on prend le premier)
    """
    nom_part = nom.strip().split()[0] if nom.strip() else ""
    prenom_part = prenom.strip().split()[0] if prenom.strip() else ""
    assert nom_part and prenom_part, "nom/prenom doivent être non vides après nettoyage"
    return nom_part, prenom_part

# ============================================================
# Helpers : robust create (retry IntegrityError)
# ============================================================
def _create_user_robust(*, db: Session, user: User, nom_base: str, prenom_base: str, max_tries: int = 200) -> User:
    """
    Ajoute et commit un user, avec retry si collision (email unique ou matricule PK).
    Hypothèse : contraintes DB en place (PK matricule, UNIQUE email).
    """
    # attempt_idx = 0,1,2,... (0 = sans suffixe)
    for attempt_idx in range(0, max_tries):
        try:
            db.add(user)
            db.flush()   # force INSERT -> détecte collisions tôt
            db.commit()
            db.refresh(user)
            return user
        except IntegrityError:
            db.rollback()
            try:
                db.expunge(user)
            except Exception:
                pass

            # Pour les rôles institutionnels, on tente le candidat suivant
            if user.role in INSTITUTIONAL_ROLES:
                # attempt=0 déjà tenté (base) -> on passe à attempt=1,2,... pour suffixes
                nom_part, prenom_part = _extract_first_nom_prenom(nom_base, prenom_base)

                user.matricule = build_matricule(user.date_naissance, user.role, attempt=attempt_idx + 1)
                user.email = build_ceprea_email(prenom_part, nom_part, user.role, attempt=attempt_idx + 1)
                db.add(user)
                continue

            # Pour ADMIN (manuel), on ne peut pas inventer des valeurs
            raise HTTPException(
                status_code=400,
                detail="Collision sur matricule/email (ADMIN). Fournissez un matricule/email différents.",
            )

    raise HTTPException(
        status_code=500,
        detail=f"Impossible de créer l'utilisateur après {max_tries} tentatives (collisions répétées).",
    )


def _ensure_email_unique_manual(*, db: Session, email: str, exclude_matricule: Optional[str] = None) -> None:
    q = db.query(User).filter(func.lower(User.email) == email.lower())
    if exclude_matricule:
        q = q.filter(User.matricule != exclude_matricule)
    if q.first():
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé par un autre utilisateur.")



# ============================================================
# 1. Création manuelle d'un utilisateur
# ============================================================

@router.post(
    "/users",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    tags=["admin"],
)
async def create_user_as_admin(
    payload: AdminCreateUserRequest,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    nom_db = normalize_nom_for_db(payload.nom)
    prenom_db = normalize_prenom_for_db(payload.prenom)
    if len(payload.password) < 8:
        raise HTTPException(status_code=400, detail="Mot de passe trop court (min 8).")


    # Email / matricule : institutionnel = auto, ADMIN = manuel
    if payload.role in INSTITUTIONAL_ROLES:
        if payload.email:
            raise HTTPException(
                status_code=400,
                detail="Pour ETUDIANT/PROFESSEUR/SECRETARIAT, l'email est généré automatiquement.",
            )
        if payload.matricule:
            raise HTTPException(
                status_code=400,
                detail="Pour ETUDIANT/PROFESSEUR/SECRETARIAT, le matricule est généré automatiquement.",
            )
        if not payload.date_naissance:
            raise HTTPException(
                status_code=400,
                detail="Pour ETUDIANT/PROFESSEUR/SECRETARIAT, la date de naissance est requise (matricule ddmmyy).",
            )

        nom_part, prenom_part = _extract_first_nom_prenom(nom_db, prenom_db)

        email = build_ceprea_email(prenom_part, nom_part, payload.role, attempt=0)
        matricule = build_matricule(payload.date_naissance, payload.role, attempt=0)

    else:
        # ADMIN : email/matricule obligatoires
        if not payload.email or not payload.matricule:
            raise HTTPException(
                status_code=400,
                detail="Pour un rôle ADMIN, email et matricule doivent être fournis explicitement.",
            )
        
        if not payload.date_naissance:
            raise HTTPException(
                status_code=400,
                detail="Pour un rôle ADMIN, la date de naissance est requise.",
            )

        email = payload.email.strip().lower()
        matricule = payload.matricule.strip().upper()

        _ensure_email_unique_manual(db=db, email=email, exclude_matricule=None)
        if db.get(User, matricule):
            raise HTTPException(status_code=400, detail="Un utilisateur avec ce matricule existe déjà.")

    password_hash = get_password_hash(payload.password)
    status_value = payload.status or UserStatusEnum.PENDING

    user = User(
        matricule=matricule,
        nom=nom_db,
        prenom=prenom_db,
        email=email,
        password_hash=password_hash,
        role=payload.role,
        status=status_value,
        date_naissance=payload.date_naissance,
    )

    created = _create_user_robust(db=db, user=user, nom_base=nom_db, prenom_base=prenom_db, max_tries=200)
    return created


# ============================================================
# 2. Liste & détail des utilisateurs
# ============================================================

@router.get(
    "/users",
    response_model=List[UserOut],
    tags=["admin"],
)
async def list_users(
    role: Optional[RoleEnum] = None,
    status_filter: Optional[UserStatusEnum] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    q = db.query(User)

    if role is not None:
        q = q.filter(User.role == role)
    if status_filter is not None:
        q = q.filter(User.status == status_filter)

    if search:
        pattern = f"%{search.strip()}%"
        q = q.filter(
            or_(
                User.matricule.ilike(pattern),
                User.nom.ilike(pattern),
                User.prenom.ilike(pattern),
                User.email.ilike(pattern),
            )
        )

    q = q.order_by(User.nom.asc(), User.prenom.asc())
    return q.offset(offset).limit(limit).all()


@router.get(
    "/users/{matricule}",
    response_model=UserOut,
    tags=["admin"],
)
async def get_user_detail(
    matricule: str,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule.strip().upper())
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    return user


# ============================================================
# 3. Mise à jour d'un utilisateur (immuable : role/email/matricule/date_naissance)
# ============================================================

@router.patch(
    "/users/{matricule}",
    response_model=UserOut,
    tags=["admin"],
)
async def update_user_as_admin(
    matricule: str,
    payload: AdminUpdateUserRequest,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Version "immuable" :
      - role NON modifiable
      - email NON modifiable
      - matricule NON modifiable (PK)
      - (recommandé) date_naissance NON modifiable (matricule dérivé)
    Modifiable :
      - nom, prenom, status, password
    """
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule.strip().upper())
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    previous_status = user.status
    data = payload.model_dump(exclude_unset=True)
    if not data:
        return user
    
    if "password" in data and data["password"] and len(data["password"]) < 8:
        raise HTTPException(status_code=400, detail="Mot de passe trop court (min 8).")


    # Blocage rôle
    if "role" in data and data["role"] != user.role:
        raise HTTPException(
            status_code=400,
            detail="Le rôle d'un utilisateur est immuable et ne peut pas être modifié.",
        )

    # Blocage email
    if "email" in data and data["email"] and data["email"].strip().lower() != user.email:
        raise HTTPException(
            status_code=400,
            detail="L'email d'un utilisateur est immuable et ne peut pas être modifié.",
        )

    # Blocage date_naissance (recommandé pour cohérence matricule ddmmyy)
    if "date_naissance" in data and data["date_naissance"] != user.date_naissance:
        raise HTTPException(
            status_code=400,
            detail="La date de naissance est immuable dans cette version (cohérence avec le matricule).",
        )

    # Champs autorisés
    if "nom" in data:
        user.nom = normalize_nom_for_db(data["nom"])
    if "prenom" in data:
        user.prenom = normalize_prenom_for_db(data["prenom"])
    if "status" in data:
        user.status = data["status"]
    if "password" in data and data["password"]:
        user.password_hash = get_password_hash(data["password"])

    try:
        if previous_status != UserStatusEnum.ACTIVE and user.status == UserStatusEnum.ACTIVE:
            _send_welcome_message(db, user)
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError:
        db.rollback()
        # Théoriquement, on ne touche pas aux champs uniques (email/matricule),
        # mais on garde un message propre au cas où.
        raise HTTPException(
            status_code=400,
            detail="Erreur d'intégrité lors de la mise à jour.",
        )


# ============================================================
# 4. Gestion du statut d'un utilisateur
# ============================================================

@router.post(
    "/users/{matricule}/status",
    response_model=UserOut,
    tags=["admin"],
)
async def update_user_status(
    matricule: str,
    payload: AdminStatusUpdate,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule.strip().upper())
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    previous_status = user.status
    user.status = payload.status
    if previous_status != UserStatusEnum.ACTIVE and user.status == UserStatusEnum.ACTIVE:
        _send_welcome_message(db, user)
    db.commit()
    db.refresh(user)
    return user


@router.post(
    "/users/{matricule}/activate",
    response_model=UserOut,
    tags=["admin"],
)
async def activate_user(
    matricule: str,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return await update_user_status(
        matricule=matricule,
        payload=AdminStatusUpdate(status=UserStatusEnum.ACTIVE),
        current_admin=current_admin,
        db=db,
    )


@router.post(
    "/users/{matricule}/suspend",
    response_model=UserOut,
    tags=["admin"],
)
async def suspend_user(
    matricule: str,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return await update_user_status(
        matricule=matricule,
        payload=AdminStatusUpdate(status=UserStatusEnum.SUSPENDED),
        current_admin=current_admin,
        db=db,
    )


@router.post(
    "/users/{matricule}/refuse",
    response_model=UserOut,
    tags=["admin"],
)
async def refuse_user(
    matricule: str,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return await update_user_status(
        matricule=matricule,
        payload=AdminStatusUpdate(status=UserStatusEnum.REFUSED),
        current_admin=current_admin,
        db=db,
    )


# ============================================================
# 5. Suppression d'un utilisateur
# ============================================================

@router.delete(
    "/users/{matricule}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["admin"],
)
async def delete_user(
    matricule: str,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule.strip().upper())
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    db.delete(user)
    db.commit()
    return None


# ============================================================
# 6. Vue d'ensemble globale (overview)
# ============================================================

@router.get(
    "/overview",
    response_model=AdminOverviewStats,
    tags=["admin"],
)
async def get_overview(
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    assert current_admin.role == RoleEnum.ADMIN

    total_users = int(db.query(func.count(User.matricule)).scalar() or 0)

    users_by_role: Dict[str, int] = {}
    for r in RoleEnum:
        users_by_role[r.value] = int(
            db.query(func.count(User.matricule)).filter(User.role == r).scalar() or 0
        )

    users_by_status: Dict[str, int] = {}
    for s in UserStatusEnum:
        users_by_status[s.value] = int(
            db.query(func.count(User.matricule)).filter(User.status == s).scalar() or 0
        )

    total_ues = int(db.query(func.count(UE.code)).scalar() or 0)
    total_sessions = int(db.query(func.count(SessionModel.id)).scalar() or 0)
    total_presences = int(db.query(func.count(Presence.id)).scalar() or 0)
    total_reports = int(db.query(func.count(Report.id)).scalar() or 0)

    return AdminOverviewStats(
        total_users=total_users,
        users_by_role=users_by_role,
        users_by_status=users_by_status,
        total_ues=total_ues,
        total_sessions=total_sessions,
        total_presences=total_presences,
        total_reports=total_reports,
    )
