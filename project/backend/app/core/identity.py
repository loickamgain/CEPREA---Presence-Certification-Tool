# app/core/identity.py
from __future__ import annotations

# ============================================================
# Standard library
# ============================================================
import re
import unicodedata
from datetime import date

# ============================================================
# Application models
# ============================================================
from app.schema.models import RoleEnum

# -----------------------------
# Normalisation nom / prénom
# -----------------------------
def _strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")

def normalize_nom_for_db(nom: str) -> str:
    """
    Normalise un nom pour la base de données :
      - suppression des espaces superflus
      - mise en majuscules
      - suppression des accents
    """
    if nom is None:
        raise ValueError("nom ne peut pas être None")
    nom = _strip_accents(nom.strip())
    return nom.upper()

def normalize_prenom_for_db(prenom: str) -> str:
    """
     Prénom stocké en BD : première lettre en majuscule, reste en minuscules.
    """
    if prenom is None:
        raise ValueError("prenom ne peut pas être None")
    prenom = _strip_accents(prenom.strip())
    # Capitalisation simple : "jean pierre" -> "Jean Pierre"
    return " ".join(p.capitalize() for p in prenom.split())

# -----------------------------
# Génération email institutionnel
# -----------------------------


def normalize_for_email_local_part(s: str) -> str:
    """
    Normalise une string pour servir de local-part email :
    - minuscules
    - sans accents
    - supprime caractères non [a-z0-9.]
    - remplace séparateurs par '.'
    """
    s = (s or "").strip().lower()
    s = _strip_accents(s)
    s = re.sub(r"[\s_-]+", ".", s)
    s = re.sub(r"[^a-z0-9.]", "", s)
    s = re.sub(r"\.+", ".", s).strip(".")
    return s

def role_to_email_domain(role: RoleEnum) -> str:
    if role == RoleEnum.ETUDIANT:
        return "student.ceprea.be"
    if role == RoleEnum.PROFESSEUR:
        return "teacher.ceprea.be"
    if role == RoleEnum.SECRETARIAT:
        return "secretariat.ceprea.be"
    raise ValueError("Pas de domaine auto pour ADMIN")

def build_ceprea_email(prenom: str, nom: str, role: RoleEnum, attempt: int = 0) -> str:
    """
    Construit un email institutionnel. attempt permet d’éviter collision :
    attempt=0 -> prenom.nom@domain
    attempt=1 -> prenom.nom1@domain
    """
    local = normalize_for_email_local_part(f"{prenom}.{nom}")
    if not local:
        raise ValueError("Impossible de générer un local-part email")
    suffix = "" if attempt == 0 else str(attempt)
    domain = role_to_email_domain(role)
    return f"{local}{suffix}@{domain}"

# -----------------------------
# Génération matricule
# -----------------------------

def role_to_matricule_prefix(role: RoleEnum) -> str:
    if role == RoleEnum.ETUDIANT:
        return "STUD"
    if role == RoleEnum.PROFESSEUR:
        return "PROF"
    if role == RoleEnum.SECRETARIAT:
        return "SECR"
    raise ValueError("Pas de matricule auto pour ADMIN")

def build_matricule(date_naissance: date, role: RoleEnum, attempt: int = 0) -> str:
    """
    Matricule = PREFIX + ddmmyy (+ suffixe si collision)
    """
    prefix = role_to_matricule_prefix(role)
    base = date_naissance.strftime("%d%m%y")
    suffix = "" if attempt == 0 else str(attempt)
    return f"{prefix}{base}{suffix}"