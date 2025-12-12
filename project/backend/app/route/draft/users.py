# app/route/users.py

from typing import List
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from passlib.context import CryptContext

from app.database.database import get_db
from app.schema.schema import (
    UserCreate,
    UserUpdate,
    UserOut,
    UserRegister,
)
from app.schema.models import User, RoleEnum, UserStatusEnum  # Enums & modèle User
from app.core.security import require_admin  # protection des routes admin

router = APIRouter(prefix="/users", tags=["users"])

# ============================================================
# FONCTIONS DE NORMALISATION NOM / PRENOM
# ============================================================

def normalize_nom(nom: str) -> str:
    """
    Transforme un nom de famille arbitraire en MAJUSCULES.

    Exemple :
        "Kamgain Meupiap" -> "KAMGAIN MEUPIAP"
    """
    assert isinstance(nom, str), "nom doit être une chaîne de caractères"
    parts = nom.strip().split()
    # Si la liste est vide, on laisse l'exception se produire (nom obligatoire côté schéma)
    return " ".join(p.upper() for p in parts)


def normalize_prenom(prenom: str) -> str:
    """
    Transforme des prénoms en "Capitalized".

    Exemple :
        "loic franck" -> "Loic Franck"
    """
    assert isinstance(prenom, str), "prenom doit être une chaîne de caractères"
    parts = prenom.strip().split()
    return " ".join(p.capitalize() for p in parts)


# ============================================================
# CONFIGURATION HASH MOT DE PASSE
# ============================================================

# Contexte de hashage pour bcrypt.
# NOTE : cohérent avec ce qui est utilisé dans app/core/security.py
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """
    Hash un mot de passe en clair avec bcrypt.
    """
    assert isinstance(password, str) and password, "password doit être une chaîne non vide"
    return pwd_context.hash(password)


# ============================================================
# FONCTIONS UTILITAIRES
# ============================================================

def generate_matricule(role: RoleEnum, date_naissance: date, db: Session) -> str:
    """
    Génère un matricule du type :
      - ETUDIANT    -> STUddmmyy
      - PROFESSEUR  -> PROddmmyy
      - SECRETARIAT -> SECRddmmyy

    et ajoute un suffixe numérique en cas de collision (STU1803022, STU1803023, ...).

    NOTE : on ne gère pas ADMIN ici, l'admin unique est créé par script.
    """
    assert isinstance(date_naissance, date), "date_naissance doit être un objet date"
    assert role in (RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT), (
        "generate_matricule ne doit être appelé que pour ETUDIANT/PROFESSEUR/SECRETARIAT"
    )

    role_prefix = {
        RoleEnum.ETUDIANT: "STU",
        RoleEnum.PROFESSEUR: "PRO",
        RoleEnum.SECRETARIAT: "SECR",
    }[role]

    suffix = date_naissance.strftime("%d%m%y")  # ex: 18/03/2002 -> "180302"
    base = f"{role_prefix}{suffix}"
    matricule = base
    i = 1

    # On boucle tant qu'un utilisateur possède déjà ce matricule
    while db.query(User).filter(User.matricule == matricule).first() is not None:
        i += 1
        matricule = f"{base}{i}"

    assert matricule.startswith(role_prefix), "le préfixe du matricule doit rester cohérent avec le rôle"
    return matricule


def generate_email(prenom: str, nom: str, role: RoleEnum, db: Session) -> str:
    """
    Génère un email du type (toujours en minuscules) :
      - Étudiant   : lkamgain@student.ceprea.be
      - Professeur : lkamgain@teacher.ceprea.be
      - Secrétaire : lkamgain@secretary.ceprea.be

    avec gestion des collisions (lkamgain2@..., lkamgain3@..., etc.).

    NOTE : pas de domaine admin ici, l'admin unique est créé par script.
    """
    assert role in (RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR, RoleEnum.SECRETARIAT), (
        "generate_email ne doit être appelé que pour ETUDIANT/PROFESSEUR/SECRETARIAT"
    )

    role_domain = {
        RoleEnum.ETUDIANT: "student.ceprea.be",
        RoleEnum.PROFESSEUR: "teacher.ceprea.be",
        RoleEnum.SECRETARIAT: "secretary.ceprea.be",
    }
    domain = role_domain[role]

    # On travaille en minuscules pour l'identifiant
    prenom_clean = prenom.strip().split()[0].lower()  # "loic"
    nom_clean = nom.strip().split()[0].lower()        # "kamgain"

    assert prenom_clean, "le prénom ne doit pas être vide après strip/split"
    assert nom_clean, "le nom ne doit pas être vide après strip/split"

    initial = prenom_clean[0]                         # "l"
    base_user = f"{initial}{nom_clean}"               # "lkamgain"
    email_local = base_user
    i = 1

    # On s'assure de l'unicité de l'email (même domaine)
    while db.query(User).filter(User.email == f"{email_local}@{domain}").first() is not None:
        i += 1
        email_local = f"{base_user}{i}"

    email = f"{email_local}@{domain}"
    assert email == email.lower(), "l'email doit être entièrement en minuscules"
    return email


def notify_admin_new_registration(user: User) -> None:
    """
    Placeholder de notification pour l'administrateur.

    À remplacer plus tard par :
      - envoi d'email
      - notification en DB
      - WebSocket, etc.
    """
    assert isinstance(user, User), "notify_admin_new_registration attend un objet User"
    print(f"[NOTIF ADMIN] Nouvelle inscription en attente : {user.matricule} ({user.email})")


def get_existing_admin(db: Session) -> User | None:
    """
    Retourne l'unique admin (s'il existe).
    Hypothèse métier : il ne doit jamais y en avoir plus d'un.
    """
    admins = db.query(User).filter(User.role == RoleEnum.ADMIN).all()
    assert len(admins) <= 1, "Incohérence : plus d'un ADMIN trouvé en base"
    return admins[0] if admins else None


# ============================================================
# ENDPOINT D’INSCRIPTION PUBLIQUE (PAS D'AUTH)
# ============================================================

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    """
    Inscription d’un utilisateur à la plateforme CEPREA (ouverte à tous).

    Règles :
      - L'inscription en tant qu'ADMIN est interdite
        (admin unique créé par script Python).
      - Le frontend fournit :
          * nom (ex: "KAMGAIN MEUPIAP")
          * prenom (ex: "Loic Franck")
          * date_naissance
          * role (ETUDIANT / PROFESSEUR / SECRETARIAT)
          * password
      - Les noms sont stockés normalisés :
          * nom(s) de famille en MAJUSCULES
          * prénom(s) avec première lettre majuscule
      - L'email (nom d'utilisateur) est stocké entièrement en minuscules.
    """
    # Interdiction de s'inscrire en tant qu'ADMIN
    if user_in.role == RoleEnum.ADMIN:
        raise HTTPException(
            status_code=400,
            detail="L'inscription en tant qu'ADMIN est interdite. L'administrateur est créé manuellement.",
        )

    # Normalisation nom/prénom
    nom_norm = normalize_nom(user_in.nom)
    prenom_norm = normalize_prenom(user_in.prenom)
    full_name = f"{nom_norm} {prenom_norm}"

    # Génération du matricule (STU/PRO/SECR + date naissance)
    matricule = generate_matricule(user_in.role, user_in.date_naissance, db)

    # Génération de l'email (dépend du rôle, en minuscules)
    email = generate_email(prenom_norm, nom_norm, user_in.role, db)

    # Hash du mot de passe
    password_hash = hash_password(user_in.password)

    # Construction de l'objet User ORM
    user = User(
        matricule=matricule,
        nom=full_name,
        email=email,
        password_hash=password_hash,
        role=user_in.role,
        date_naissance=user_in.date_naissance,
        status=UserStatusEnum.PENDING,  # explicite, même si c'est la valeur par défaut
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    # Notifier l'administrateur (placeholder)
    notify_admin_new_registration(user)

    return user


# ============================================================
# ENDPOINTS CRUD (ADMIN UNIQUEMENT)
# ============================================================

@router.get("/", response_model=List[UserOut], dependencies=[Depends(require_admin)])
def list_users(db: Session = Depends(get_db)):
    """
    Liste de tous les utilisateurs.
    Accès réservé à l'ADMIN (require_admin).
    """
    users = db.query(User).all()
    return users


@router.get("/{matricule}", response_model=UserOut, dependencies=[Depends(require_admin)])
def get_user(matricule: str, db: Session = Depends(get_db)):
    """
    Détails d'un utilisateur à partir de son matricule.
    Accès réservé à l'ADMIN.
    """
    user = db.query(User).filter(User.matricule == matricule).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur non trouvé")
    return user


@router.post("/", response_model=UserOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
def create_user(user_in: UserCreate, db: Session = Depends(get_db)):
    """
    Création d’un utilisateur par l’ADMIN (backoffice).
    Accès réservé à l'ADMIN.

    Ici, on considère que l'ADMIN envoie déjà le nom au bon format :
      - NOM(S) en majuscules, prénom(s) avec majuscule.
    """
    existing = db.query(User).filter(User.matricule == user_in.matricule).first()
    if existing:
        raise HTTPException(status_code=400, detail="Un utilisateur avec ce matricule existe déjà")

    existing_email = db.query(User).filter(User.email == user_in.email.lower()).first()
    if existing_email:
        raise HTTPException(status_code=400, detail="Un utilisateur avec cet email existe déjà")

    # Si on essaie de créer un ADMIN, s'assurer qu'il n'y en a pas déjà un
    if user_in.role == RoleEnum.ADMIN:
        admin = get_existing_admin(db)
        if admin is not None:
            raise HTTPException(
                status_code=400,
                detail="Un administrateur existe déjà. Il ne peut y avoir qu'un seul ADMIN.",
            )

    email_lower = user_in.email.lower()
    assert email_lower == email_lower.lower(), "l'email doit être en minuscules"

    user = User(
        matricule=user_in.matricule,
        nom=user_in.nom,
        email=email_lower,
        password_hash=hash_password(user_in.password),
        role=user_in.role,
        date_naissance=user_in.date_naissance,
        status=UserStatusEnum.PENDING,
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.put("/{matricule}", response_model=UserOut, dependencies=[Depends(require_admin)])
def update_user(matricule: str, user_in: UserUpdate, db: Session = Depends(get_db)):
    """
    Mise à jour des infos d'un utilisateur.
    Accès réservé à l'ADMIN.

    Règles spécifiques ADMIN :
      - On ne peut pas transformer un autre utilisateur en ADMIN si un admin existe déjà.
      - On ne modifie pas le rôle de l'administrateur unique via l'API.
    """
    user = db.query(User).filter(User.matricule == matricule).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")

    # Changement de rôle
    if user_in.role is not None:
        # 1) Si on touche à l'ADMIN existant
        if user.role == RoleEnum.ADMIN and user_in.role != RoleEnum.ADMIN:
            raise HTTPException(
                status_code=400,
                detail="Impossible de modifier le rôle de l'administrateur unique via l'API.",
            )

        # 2) Si on veut promouvoir quelqu'un en ADMIN
        if user.role != RoleEnum.ADMIN and user_in.role == RoleEnum.ADMIN:
            admin = get_existing_admin(db)
            if admin is not None and admin.matricule != user.matricule:
                raise HTTPException(
                    status_code=400,
                    detail="Un administrateur existe déjà. Impossible d'en créer un deuxième.",
                )
            user.role = user_in.role

    if user_in.nom is not None:
        user.nom = user_in.nom
    if user_in.email is not None:
        email_lower = user_in.email.lower()
        assert email_lower == email_lower.lower(), "l'email doit être en minuscules"
        user.email = email_lower
    if user_in.password is not None:
        user.password_hash = hash_password(user_in.password)
    if user_in.status is not None:
        user.status = user_in.status
    if user_in.date_naissance is not None:
        user.date_naissance = user_in.date_naissance

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{matricule}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)])
def delete_user(matricule: str, db: Session = Depends(get_db)):
    """
    Suppression d'un utilisateur.
    Accès réservé à l'ADMIN.

    Règle :
      - On ne supprime pas l'ADMIN unique via l'API.
    """
    user = db.query(User).filter(User.matricule == matricule).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")

    if user.role == RoleEnum.ADMIN:
        raise HTTPException(
            status_code=400,
            detail="Impossible de supprimer l'administrateur unique via l'API.",
        )

    db.delete(user)
    db.commit()
    return None


# ============================================================
# VALIDATION / REFUS PAR L’ADMIN (protégées)
# ============================================================

@router.post("/{matricule}/validate", response_model=UserOut, dependencies=[Depends(require_admin)])
def validate_user(matricule: str, db: Session = Depends(get_db)):
    """
    Validation de l'inscription d'un utilisateur par l'ADMIN.
    => status passe de PENDING à ACTIVE.
    Accès réservé à l'ADMIN.
    """
    user = db.query(User).filter(User.matricule == matricule).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")

    if user.role == RoleEnum.ADMIN:
        raise HTTPException(
            status_code=400,
            detail="Cette route ne sert pas à gérer l'administrateur unique.",
        )

    if user.status == UserStatusEnum.ACTIVE:
        raise HTTPException(status_code=400, detail="Utilisateur déjà actif")

    user.status = UserStatusEnum.ACTIVE
    db.commit()
    db.refresh(user)
    return user


@router.post(
    "/{matricule}/reject",
    response_model=UserOut,
    dependencies=[Depends(require_admin)],
)
def reject_user(matricule: str, db: Session = Depends(get_db)):
    """
    Refus de l'inscription d'un utilisateur par l'ADMIN.
    => status passe à REFUSED.
    Accès réservé à l'ADMIN.
    """
    user = db.query(User).filter(User.matricule == matricule).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")

    if user.role == RoleEnum.ADMIN:
        raise HTTPException(
            status_code=400,
            detail="Cette route ne sert pas à gérer l'administrateur unique.",
        )

    if user.status == UserStatusEnum.REFUSED:
        raise HTTPException(status_code=400, detail="Utilisateur déjà refusé")

    user.status = UserStatusEnum.REFUSED
    db.commit()
    db.refresh(user)
    return user
