# app/route/admin.py
"""
Routes liées au rôle ADMIN dans CEPREA.

Fonctionnalités offertes à l'administrateur :
  - Créer manuellement des utilisateurs de tout type :
        * ETUDIANT  → email @student.ceprea.be + matricule STUDddmmyy
        * PROFESSEUR → email @teacher.ceprea.be + matricule PROFddmmyy
        * SECRETARIAT → email @secretariat.ceprea.be + matricule SECRddmmyy
        * ADMIN → email/matricule fournis manuellement
  - Consulter la liste des utilisateurs (avec filtres).
  - Consulter le détail d'un utilisateur.
  - Modifier les informations d'un utilisateur (nom, prénom, date de naissance,
    rôle, email, mot de passe, statut).
  - Gérer le statut d'un utilisateur (PENDING, ACTIVE, REFUSED, SUSPENDED).
  - Supprimer un utilisateur.
  - Consulter une vue d'ensemble des statistiques globales du système.

Toutes les routes sont protégées par require_admin.
"""

from datetime import date
from typing import List, Optional, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import or_, func
from sqlalchemy.orm import Session

from app.core.deps import require_admin
from app.core.security import get_password_hash
from app.database.database import get_db
from app.schema.models import (
    User,
    UE,
    Session as SessionModel,
    Presence,
    Report,
    RoleEnum,
    UserStatusEnum,
)
from app.schema.schema import (
    UserOut,
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    AdminStatusUpdate,
    AdminOverviewStats,

)
router = APIRouter()

# ============================================================
# Fonctions utilitaires de normalisation & génération
# ============================================================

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


def _extract_first_nom_prenom(nom: str, prenom: str) -> tuple[str, str]:
    """
    Extrait :
      - le premier nom de famille (si espaces composés, on prend la première partie)
      - le premier prénom (si plusieurs prénoms, on prend le premier)

    Utile pour la génération de l’email institutionnel.
    """
    nom_part = nom.strip().split()[0] if nom.strip() else ""
    prenom_part = prenom.strip().split()[0] if prenom.strip() else ""
    assert nom_part and prenom_part, "nom/prenom doivent être non vides après nettoyage"
    return nom_part, prenom_part


def _generate_institutional_email(nom: str, prenom: str, role: RoleEnum) -> str:
    """
    Génère un email institutionnel pour les rôles :
      - ETUDIANT      → première lettre du premier prénom + premier nom en entier, en minuscules,
                        suffixe @student.ceprea.be
      - PROFESSEUR    → ... @teacher.ceprea.be
      - SECRETARIAT   → ... @secretariat.ceprea.be

    Exemple :
      prenom = "Loïc Franck", nom = "KAMGAIN MEUPIAP"
        → local-part = "lkamgain"
      Role = ETUDIANT
        → email = "lkamgain@student.ceprea.be"
    """
    if role not in {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}:
        raise ValueError("Génération d'email automatique seulement pour ETUDIANT/PROFESSEUR/SECRETARIAT.")

    nom_part, prenom_part = _extract_first_nom_prenom(nom, prenom)
    local_part = prenom_part[0].lower() + nom_part.lower()

    if role == RoleEnum.ETUDIANT:
        domain = "@student.ceprea.be"
    elif role == RoleEnum.PROFESSEUR:
        domain = "@teacher.ceprea.be"
    else:  # SECRETARIAT
        domain = "@secretariat.ceprea.be"

    email = local_part + domain
    return email


def _generate_matricule(date_naissance: date, role: RoleEnum) -> str:
    """
    Génère un matricule selon le format imposé dans l’énoncé :

      - ETUDIANT      → STUDddmmyy
      - SECRETARIAT   → SECRddmmyy
      - PROFESSEUR    → PROFddmmyy

    où ddmmyy correspond à la date de naissance (jour, mois, année sur 2 chiffres).

    Exemple :
      date_naissance = 18/03/2002
        → "180302"

      ETUDIANT → "STUD180302"
    """
    if role not in {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}:
        raise ValueError("Génération automatique du matricule seulement pour ETUDIANT/PROFESSEUR/SECRETARIAT.")

    dd = f"{date_naissance.day:02d}"
    mm = f"{date_naissance.month:02d}"
    yy = f"{date_naissance.year % 100:02d}"
    suffix = f"{dd}{mm}{yy}"

    if role == RoleEnum.ETUDIANT:
        prefix = "STUD"
    elif role == RoleEnum.SECRETARIAT:
        prefix = "SECR"
    else:  # PROFESSEUR
        prefix = "PROF"

    return prefix + suffix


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
    """
    Crée un utilisateur de n'importe quel rôle (ETUDIANT, PROFESSEUR, SECRETARIAT, ADMIN).

    Règles :
      - nom stocké en MAJUSCULES,
      - prénom stocké capitalisé (Premièrelettre + minuscules),
      - pour ETUDIANT/PROFESSEUR/SECRETARIAT :
          * email/matricule générés si non fournis (selon les formats de l’énoncé),
      - pour ADMIN :
          * email & matricule doivent être fournis explicitement (sinon 400).
      - Unicité :
          * échec si email déjà pris
          * échec si matricule déjà pris
    """
    assert current_admin.role == RoleEnum.ADMIN

    # Normalisation des noms
    nom_db = _normalize_nom_for_db(payload.nom)
    prenom_db = _normalize_prenom_for_db(payload.prenom)

    # Email
    if payload.email:
        email = payload.email.strip().lower()
    else:
        if payload.role in {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}:
            email = _generate_institutional_email(nom_db, prenom_db, payload.role)
        else:
            raise HTTPException(
                status_code=400,
                detail="Pour un rôle ADMIN, l'email doit être fourni explicitement.",
            )

    # Matricule
    if payload.matricule:
        matricule = payload.matricule.strip().upper()
    else:
        if payload.role in {RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT}:
            matricule = _generate_matricule(payload.date_naissance, payload.role)
        else:
            raise HTTPException(
                status_code=400,
                detail="Pour un rôle ADMIN, le matricule doit être fourni explicitement.",
            )

    # Vérifier unicité email + matricule
    if db.get(User, matricule):
        raise HTTPException(status_code=400, detail="Un utilisateur avec ce matricule existe déjà.")

    existing_email = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )
    if existing_email:
        raise HTTPException(status_code=400, detail="Un utilisateur avec cet email existe déjà.")

    # Hash du mot de passe
    password_hash = get_password_hash(payload.password)

    # Choix du statut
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

    # Invariants de cohérence
    assert user.role == payload.role
    assert user.matricule == matricule
    assert user.email == email

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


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
    """
    Liste les utilisateurs avec filtres :

      - role: filtre par rôle (ETUDIANT, PROFESSEUR, SECRETARIAT, ADMIN)
      - status_filter: filtre par statut (PENDING, ACTIVE, REFUSED, SUSPENDED)
      - search: texte libre sur matricule / nom / prénom / email
      - limit/offset: pagination simple
    """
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

    users = q.offset(offset).limit(limit).all()
    return users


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
    """
    Retourne le détail d'un utilisateur à partir de son matricule.
    """
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule)
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    return user


# ============================================================
# 3. Mise à jour d'un utilisateur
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
    Met à jour les informations d'un utilisateur.

    Champs modifiables :
      - nom, prénom, date_naissance
      - role
      - status
      - email (avec vérification d'unicité)
      - password (reset du mot de passe, re-hashé)
    """
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule)
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    data = payload.dict(exclude_unset=True)
    if not data:
        return user

    if "nom" in data:
        user.nom = _normalize_nom_for_db(data["nom"])
    if "prenom" in data:
        user.prenom = _normalize_prenom_for_db(data["prenom"])
    if "date_naissance" in data:
        user.date_naissance = data["date_naissance"]

    if "role" in data:
        user.role = data["role"]

    if "status" in data:
        user.status = data["status"]

    if "email" in data:
        new_email = data["email"].strip().lower()
        if new_email != user.email:
            existing = (
                db.query(User)
                .filter(User.email == new_email)
                .first()
            )
            if existing:
                raise HTTPException(status_code=400, detail="Cet email est déjà utilisé par un autre utilisateur.")
            user.email = new_email

    if "password" in data and data["password"]:
        user.password_hash = get_password_hash(data["password"])

    db.commit()
    db.refresh(user)
    return user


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
    """
    Change le statut d'un utilisateur.

    Exemple d'utilisation typique :
      - passer de PENDING → ACTIVE après validation de l'inscription,
      - mettre en SUSPENDED pour bloquer l'accès,
      - REFUSED pour refuser une demande.
    """
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule)
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    user.status = payload.status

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
    """
    Raccourci pour mettre un utilisateur en statut ACTIVE.
    """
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
    """
    Raccourci pour mettre un utilisateur en statut SUSPENDED.
    """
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
    """
    Raccourci pour mettre un utilisateur en statut REFUSED.
    """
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
    """
    Supprime complètement un utilisateur.

    Remarque :
      - En production, il faudrait éventuellement gérer les effets de bord
        (présences, rapports, etc.) via des stratégies de suppression logique
        ou de réaffectation. Ici, on applique une suppression simple.
    """
    assert current_admin.role == RoleEnum.ADMIN

    user = db.get(User, matricule)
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
    """
    Retourne quelques statistiques globales utiles pour le tableau de bord admin :

      - total_users
      - users_by_role
      - users_by_status
      - total_ues
      - total_sessions
      - total_presences
      - total_reports
    """
    assert current_admin.role == RoleEnum.ADMIN

    total_users = db.query(func.count(User.matricule)).scalar() or 0

    users_by_role: Dict[str, int] = {}
    for r in RoleEnum:
        count = (
            db.query(func.count(User.matricule))
            .filter(User.role == r)
            .scalar()
            or 0
        )
        users_by_role[r.value] = count

    users_by_status: Dict[str, int] = {}
    for s in UserStatusEnum:
        count = (
            db.query(func.count(User.matricule))
            .filter(User.status == s)
            .scalar()
            or 0
        )
        users_by_status[s.value] = count

    total_ues = db.query(func.count(UE.code)).scalar() or 0
    total_sessions = db.query(func.count(SessionModel.id)).scalar() or 0
    total_presences = db.query(func.count(Presence.id)).scalar() or 0
    total_reports = db.query(func.count(Report.id)).scalar() or 0

    stats = AdminOverviewStats(
        total_users=int(total_users),
        users_by_role=users_by_role,
        users_by_status=users_by_status,
        total_ues=int(total_ues),
        total_sessions=int(total_sessions),
        total_presences=int(total_presences),
        total_reports=int(total_reports),
    )

    # Invariants de cohérence simples
    assert stats.total_users >= 0
    assert stats.total_ues >= 0
    assert stats.total_sessions >= 0

    return stats
