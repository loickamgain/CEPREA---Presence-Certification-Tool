"""
Script d'initialisation de la base CEPREA :
  0) Insertion de l'administrateur (User ADMIN180302)
  1) Insertion des UEs (matières) dans la table 'ues'
  2) Import des calendriers ADE (.ics) pour créer :
       - locations (salles)
       - sessions (créneaux de cours)
       - bloc (String) des UEs (si encore vide)

À lancer depuis la racine du backend avec :
    (venv) python insert_db.py
"""

# =========================
# Imports Python standards
# =========================
import logging       # pour logguer les opérations (info, warning, erreur)
import os            # pour vérifier l'existence des fichiers ICS
import re            # pour utiliser des expressions régulières sur les codes UE
from datetime import datetime, date  # pour manipuler les dates et heures
from typing import List, Optional  # annotations de type (lisibilité)
from pathlib import Path  # pour gérer les chemins de fichiers

from zoneinfo import ZoneInfo   # pour gérer le fuseau horaire (Europe/Brussels)

# =========================
# Librairies externes
# =========================
from icalendar import Calendar  # pour parser les fichiers .ics (pip install icalendar)
from passlib.hash import pbkdf2_sha256 # pour hasher le mot de passe admin

# =========================
# SQLAlchemy (ORM)
# =========================
from sqlalchemy.orm import Session  # objet Session pour manipuler la BDD
from sqlalchemy import or_          # pour faire des filtres OR dans les requêtes
from decimal import Decimal, ROUND_HALF_UP  # pour les calculs précis de durées

# =========================
# Modèles applicatifs
# =========================
from app.schema.models import (
    UE,                 # table des Unités d'enseignement (matières)
    Location,           # table des salles
    Session as SessionModel,  # table des sessions de cours (renommée pour éviter conflit avec sqlalchemy.orm.Session)
    User,               # table des utilisateurs (dont professeurs)
    RoleEnum,           # énumération des rôles (ETUDIANT, PROFESSEUR, etc.)
    SessionTypeEnum,    # énumération du type de session (CM / TP)
    UserStatusEnum,     # énumération du statut utilisateur (PENDING, ACTIVE, ...)
)
from app.database.database import engine  # moteur SQLAlchemy connecté à MySQL

# =====================================================================
# Configuration du logging
# =====================================================================

# On crée un logger propre à ce module
logger = logging.getLogger(__name__)
# Configuration de base : log sur la sortie standard, niveau INFO
logging.basicConfig(level=logging.INFO)

# Fuseau horaire de référence de l'application (Namur / Belgique)
TZ_BRUSSELS = ZoneInfo("Europe/Brussels")

# Expression régulière pour détecter les codes UE dans les textes
# Formats acceptés :
#   - IHDCB132
#   - INFOB125
#   - ICDLB195
#   - IHDCM031
#   - EFASB253_P38909
# => 3 à 6 lettres majuscules + 2 ou 3 chiffres (+ suffixe optionnel _...)
UE_CODE_RE = re.compile(r"\b([A-Z]{3,6}\d{2,3}(?:_[A-Z0-9]+)?)\b")

# Code de salle du type I02, I21, PA02, ...
ROOM_CODE_RE = re.compile(r"\b([A-Z]{1,2}\d{2})\b")

ROOM_TYPE_KEYWORDS = [
    "Séminaire",
    "Auditoire",
    "Pool informatique",
    "Salle polyvalente",
    # On NE met PAS "Salle académique" ici, pour ne pas en faire un type_salle
]


# =====================================================================
# 0. Insertion de l'administrateur
# =====================================================================

MAX_BCRYPT_BYTES = 72  # limite technique de bcrypt (72 octets maximum)

def insert_admin(session: Session) -> None:
    """
    Crée un utilisateur ADMIN s'il n'existe pas déjà.

    Admin souhaité :
      - matricule : ADMIN180302 (ADMIN + JJMMYY de la date de naissance)
      - date_naissance : 18/03/2002
      - nom : "KAMGAIN MEUPIAP"
      - prenom : "Loic Franck"
      - email : "lkamgain@admin.ceprea.be"
      - role : ADMIN
      - status : ACTIVE
    """
    # Définition des données de l’admin
    admin_date_naissance = date(2002, 3, 18)
    admin_matricule = "ADMIN" + admin_date_naissance.strftime("%d%m%y")  # ADMIN180302

    admin_nom = "KAMGAIN MEUPIAP"
    admin_prenom = "Loic Franck"
    admin_email = "lkamgain@admin.ceprea.be"
    admin_password_clair = "admin1234*"  # mot de passe en clair (sera hashé)

    # Vérification de la limite bcrypt : 72 OCTETS maximum en UTF-8
    password_bytes = admin_password_clair.encode("utf-8")
    assert (
        len(password_bytes) <= MAX_BCRYPT_BYTES
    ), f"Mot de passe admin trop long pour bcrypt ({len(password_bytes)} bytes > 72)."

    # Hashage du mot de passe
    admin_password_hash = pbkdf2_sha256.hash(admin_password_clair)

    # Vérifier si un utilisateur avec ce matricule OU cet email existe déjà
    existing = (
        session.query(User)
        .filter(
            or_(
                User.matricule == admin_matricule,
                User.email == admin_email,
            )
        )
        .first()
    )

    if existing:
        logger.warning(
            f"[ADMIN] Un utilisateur existe déjà avec matricule/email "
            f"(matricule={existing.matricule}, email={existing.email})."
        )
        # Vérification minimale de cohérence
        assert existing.role == RoleEnum.ADMIN, \
            "L'utilisateur existant n'a pas le rôle ADMIN (incohérence de données)."
        return

    # Création de l'objet User pour l'admin
    admin_user = User(
        matricule=admin_matricule,
        nom=admin_nom,
        prenom=admin_prenom,
        email=admin_email,
        password_hash=admin_password_hash,
        role=RoleEnum.ADMIN,
        status=UserStatusEnum.ACTIVE,
        date_naissance=admin_date_naissance,
    )

    # Assertions pré-insertion (sanity checks)
    assert admin_user.date_naissance == admin_date_naissance
    assert admin_user.role == RoleEnum.ADMIN
    assert admin_user.status == UserStatusEnum.ACTIVE

    # Ajout à la session (sera commit avec le reste dans main())
    session.add(admin_user)
    logger.info(
        f"[ADMIN] Administrateur ajouté à la session : "
        f"matricule={admin_matricule}, email={admin_email}"
    )


# =====================================================================
# 1. Données des UEs (blocs 1, 2, 3 et Master 60)
# =====================================================================
# Remarque importante :
#   - Ici, le champ "bloc" est NUMÉRIQUE (1, 2, 3, 4)
#   - Il sera converti en String ("BLOC 1 HD", "MASTER 60 HD", ...) plus bas
# =====================================================================

UES_DATA = [
    # ============================================================
    # ======================= BLOC 1 =============================
    # ============================================================
    {
        "code": "IHDCB131",
        "nom": "Programmation 1",
        "credits": 10,
        "bloc": 1,           # bloc 1 de bac
        "quadri": 1,         # Q1
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB132",
        "nom": "Programmation 2",
        "credits": 10,
        "bloc": 1,
        "quadri": 2,         # Q2
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB136",
        "nom": "Systèmes d'exploitation",
        "credits": 5,
        "bloc": 1,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },

    # ----- Bloc 1 - Mathématiques -----
    {
        "code": "IHDCB121",
        "nom": "Mathématiques pour l'informatique (1e partie)",
        "credits": 10,
        "bloc": 1,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },

    # ----- Bloc 1 - Sciences et techniques -----
    {
        "code": "IHDCB142",
        "nom": "Fonctions et concepts des ordinateurs",
        "credits": 10,
        "bloc": 1,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },

    # ----- Bloc 1 - Sciences humaines et économiques -----
    {
        "code": "IHDCB112",
        "nom": "La technologie, la science et nous",
        "credits": 5,
        "bloc": 1,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCB128",
        "nom": "Droit du numérique",
        "credits": 5,
        "bloc": 1,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },

    # ----- Bloc 1 - Langues -----
    {
        "code": "ICDLB195",
        "nom": "English II (Level B1 and above)",
        "credits": 5,
        "bloc": 1,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },

    # ============================================================
    # ======================= BLOC 2 =============================
    # ============================================================

    # ----- Bloc 2 - Informatique -----
    {
        "code": "IHDCB232",
        "nom": "Algorithmique 1",
        "credits": 10,
        "bloc": 2,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB234",
        "nom": "Bases de données 1",
        "credits": 10,
        "bloc": 2,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCB237",
        "nom": "Conception et programmation orientée objet",
        "credits": 10,
        "bloc": 2,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB236",
        "nom": "Télécommunications et réseaux",
        "credits": 5,
        "bloc": 2,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },

    # ----- Bloc 2 - Mathématiques -----
    {
        "code": "IHDCB231",
        "nom": "Probabilité et statistiques",
        "credits": 10,
        "bloc": 2,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCB222",
        "nom": "Mathématiques pour l'informatique (2e partie)",
        "credits": 10,
        "bloc": 2,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },

    # ----- Bloc 2 - Sciences humaines et économiques -----
    {
        "code": "EFASB253_P38909",
        "nom": "Principes de gestion - Partim",
        "credits": 5,
        "bloc": 2,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },

    # ============================================================
    # ======================= BLOC 3 =============================
    # ============================================================

    # ----- Bloc 3 - Informatique -----
    {
        "code": "IHDCB330",
        "nom": "Interaction humain-machine",
        "credits": 5,
        "bloc": 3,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCB333",
        "nom": "Analyse de données",
        "credits": 5,
        "bloc": 3,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCB336",
        "nom": "Architecture des applications web",
        "credits": 10,
        "bloc": 3,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 10.0,
    },
    {
        "code": "IHDCB331",
        "nom": "Algorithmique 2",
        "credits": 10,
        "bloc": 3,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB332",
        "nom": "Syntaxe et sémantique des langages",
        "credits": 10,
        "bloc": 3,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,  # 25h ex. (Q1) + 5h ex. (Q2)
    },
    {
        "code": "IHDCB334",
        "nom": "Bases de données 2",
        "credits": 5,
        "bloc": 3,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCB335",
        "nom": "Analyse et Modélisation des Systèmes d'Information",
        "credits": 10,
        "bloc": 3,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB339",
        "nom": "Initiation à la démarche scientifique",
        "credits": 5,
        "bloc": 3,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },

    # ============================================================
    # ======================= MASTER 60 ==========================
    # ============================================================

    # ----- Tronc commun -----
    {
        "code": "IHDCM037",
        "nom": "Machine learning",
        "credits": 3,
        "bloc": 4,          # 4 = Master 60 (sera converti en "MASTER 60 HD")
        "quadri": 1,
        "nb_heures_cm": 15.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCM031",
        "nom": "Génie logiciel",
        "credits": 5,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCM032",
        "nom": "Laboratoire d'ingénierie du logiciel",
        "credits": 9,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 45.0,
    },
    {
        "code": "IHDCM033",
        "nom": "Ingénierie des architectures logicielles",
        "credits": 5,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCM035",
        "nom": "Sécurité informatique",
        "credits": 3,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCM012",
        "nom": "Éthique du numérique",
        "credits": 3,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCM050",
        "nom": "Mémoire",
        "credits": 24,
        "bloc": 4,
        "quadri": 2,        # symbolique ici
        "nb_heures_cm": None,
        "nb_heures_tp": None,
    },

    # ----- Cours au choix -----
    {
        "code": "IHDCM321",
        "nom": "Théorie des graphes et réseaux de Petri",
        "credits": 4,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCM013",
        "nom": "Algorithmique en bioinformatique",
        "credits": 4,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
    {
        "code": "IHDCM038",
        "nom": "Bases de la psychologie pour l'informatique",
        "credits": 4,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 0.0,
    },
    {
        "code": "IHDCM036",
        "nom": "Intelligence artificielle et programmation symbolique",
        "credits": 4,
        "bloc": 4,
        "quadri": 2,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 15.0,
    },
]


# =====================================================================
# 2. Helpers pour les blocs (numérique -> String) & parsing DESCRIPTION
# =====================================================================

def bloc_num_to_label(bloc_num: int) -> str:
    """
    Convertit un numéro de bloc (1,2,3,4) en libellé String
    adapté à la colonne UE.bloc (qui est de type String).
    """
    mapping = {
        1: "BLOC 1 HD",
        2: "BLOC 2 HD",
        3: "BLOC 3 HD",
        4: "MASTER 60 HD",
    }
    assert bloc_num in mapping, f"Bloc numérique inconnu : {bloc_num}"
    return mapping[bloc_num]


def extract_group(lines: List[str]) -> Optional[str]:
    """
    Dans la DESCRIPTION d'un évènement ICS, cherche une ligne
    qui correspond à un groupe / bloc.
    """
    candidates = []
    for l in lines:
        up = l.upper()
        if "BLOC" in up or "MA60" in up or "GROUPE" in up:
            candidates.append(l.strip())

    if not candidates:
        return None

    # On préfère celles qui commencent par un chiffre (1/2/3) ou par MA60
    for c in candidates:
        cu = c.upper().replace(" ", "")
        if cu.startswith("MA60") or (len(cu) > 0 and cu[0].isdigit()):
            return c

    return candidates[0]


def extract_ue_code_from_text(text: str) -> Optional[str]:
    """
    Extraction robuste d'un code UE depuis un texte "déjà normalisé":
    - gère les cas ADE où le code est sur une ligne foldée
      (ex: 'IHDCB132 Programmati' + continuation sur la ligne suivante)
    - gère EFASB253_P38909, etc.
    """
    if not text:
        return None

    # 1) Supprimer les retours à la ligne + espaces de continuation restants
    text = re.sub(r"\n[ \t]+", "", text)

    # 2) Certains exports ADE peuvent contenir des sauts de ligne au milieu du mot.
    #    On "compacte" juste assez pour ne pas casser les codes :
    #    - on remplace les sauts de ligne par un espace
    compact = text.replace("\r\n", "\n").replace("\r", "\n").replace("\n", " ")

    m = UE_CODE_RE.search(compact.upper())
    return m.group(1) if m else None


def normalize_ics_text(s: str) -> str:
    """
    Normalisation de la valeur DESCRIPTION/LOCATION/SUMMARY telle que récupérée
    via icalendar :
      - unescape ICS (\n, \,, \;, \\)
      - suppression des continuations éventuelles dans la valeur
    """
    if not s:
        return ""

    # 1) Unescape ICS (cas ADE fréquent)
    s = s.replace("\\n", "\n").replace("\\N", "\n")
    s = s.replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")

    # 2) Unfold "dans la valeur" (certaines libs laissent des \n + espace dans le texte)
    s = re.sub(r"\n[ \t]+", "", s)

    return s


def parse_description(raw_description: str, summary: str = ""):
    """
    Transforme la DESCRIPTION ICS brute en informations structurées :

      - groupe : ligne représentant le groupe / bloc (ex. "1BLOCHD")
      - ue_code : code UE (ex. "IHDCB132")

    IMPORTANT :
      - on normalise d'abord la DESCRIPTION ;
      - on extrait le groupe à partir des lignes ;
      - on extrait le code UE de manière robuste (DESCRIPTION, puis fallback SUMMARY).
    """
    # Sanity check : on s'assure que DESCRIPTION est bien une string
    assert isinstance(raw_description, str), "DESCRIPTION doit être une string"

    desc = normalize_ics_text(raw_description or "")

    # lines pour l'extraction du groupe
    lines = [l.strip() for l in desc.splitlines() if l.strip()]

    groupe = extract_group(lines)

    # Extraction UE code (robuste) : DESCRIPTION d'abord, puis fallback SUMMARY
    ue_code = extract_ue_code_from_text(desc)
    if not ue_code:
        ue_code = extract_ue_code_from_text(normalize_ics_text(summary or ""))

    return groupe, ue_code


def infer_bloc_label(groupe: Optional[str], ue_code: str) -> Optional[str]:
    """
    Déduit le libellé de bloc (String) à partir de :
      - la ligne de groupe / bloc
      - le code UE
    """
    assert isinstance(ue_code, str) and ue_code, "ue_code doit être une string non vide"

    g = (groupe or "").upper().replace(" ", "")
    code = ue_code.upper()

    # Master 60
    if "MA60" in g or code.startswith("IHDCM") or code.startswith("INFOM"):
        return "MASTER 60 HD"

    # Bloc 1, 2, 3 (Bachelier)
    if "1BLOC" in g:
        return "BLOC 1 HD"
    if "2BLOC" in g:
        return "BLOC 2 HD"
    if "3BLOC" in g:
        return "BLOC 3 HD"

    return None


# =====================================================================
# 3. Locations, profs, sessions : helpers ICS
# =====================================================================

ROOM_INVERT_RE = re.compile(
    r"^(?P<code>[A-Z]\d{2})\s+(?P<type>(Séminaire|Auditoire|Salle polyvalente|Pool informatique))$",
    re.IGNORECASE,
)

def normalize_room_name(name: str) -> str:
    """
    Normalise les noms de salles ADE en privilégiant : "<Type> <Code>"
    Exemples:
      - "I33 Séminaire" -> "Séminaire I33"
      - "I02 Auditoire" -> "Auditoire I02"
      - "I23 Salle polyvalente" -> "Salle polyvalente I23"
      - "Pool informatique I21 (...)" reste inchangé (déjà ok)
    """
    if not name:
        return name

    name = name.strip()

    # Cas simple: "I33 Séminaire"
    m = ROOM_INVERT_RE.match(name)
    if m:
        code = m.group("code").upper()
        t = m.group("type")
        # conserver la casse d'origine "Séminaire", "Auditoire"...
        # (si la source est en lowercase à cause d'IGNORECASE, on remet une casse propre)
        t_norm = t[0].upper() + t[1:] if t else t
        return f"{t_norm} {code}"

    return name

def is_distance_location(location_raw: Optional[str]) -> bool:
    """
    Retourne True si la LOCATION ICS correspond à un cours à distance.
    """
    if not location_raw:
        return False  # vide = inconnu, pas distanciel

    text = location_raw.strip().lower()

    keywords = [
        "a distance",
        "à distance",
        "distanciel",
        "teams",
        "zoom",
        "en ligne",
        "online",
        "virtuel",
    ]

    return any(k in text for k in keywords)

def session_location_nom(location_raw: Optional[str], location: Optional[Location]) -> Optional[str]:
    return None if is_distance_location(location_raw) else (location.nom if location else None)

def get_or_create_location(db: Session, location_raw: Optional[str]) -> Optional[Location]:
    """
    Construit / récupère une Location (salle) à partir de la chaine LOCATION
    présente dans l'évènement ICS.

    Règles :
      - "A DISTANCE" n'est pas une salle => pas de Location créée (retourne None)
      - on extrait un code de salle (I02, I21, PA02, ...) si possible
      - on extrait un type de salle (Séminaire, Auditoire, Pool informatique, Salle polyvalente, ...)
        qui sera stocké dans Location.type_salle
      - pour les libellés du type "Salle provisoire I23", on unifie sur le code "I23"
        pour qu'il pointe vers la même Location que les autres évènements en I23.
    """
    if not location_raw:
        return None

    # Unescape de base (virgules)
    loc_str = location_raw.strip().replace("\\,", ",")

    if not loc_str:
        return None

    # Cas "A DISTANCE" => pas de salle stockée dans locations
    if is_distance_location(location_raw):
        logger.info("[Location] distanciel détecté -> aucune entrée dans 'locations'.")
        return None


    nom_brut = loc_str

    # Gestion éventuelle de la capacité : "XYZ - 42 pl"
    capacite = None
    if " - " in nom_brut:
        name_part, cap_part = nom_brut.rsplit(" - ", 1)
        nom_sans_cap = name_part.strip()
        m_cap = re.search(r"(\d+)", cap_part)
        if m_cap:
            capacite = int(m_cap.group(1))
    else:
        nom_sans_cap = nom_brut.strip()

    # Détection d'un code de salle (I02, I21, PA02, ...)
    code_match = ROOM_CODE_RE.search(nom_sans_cap)
    code = code_match.group(1) if code_match else None

    # Détection d'un type de salle (Séminaire, Auditoire, ...)
    type_salle = None
    lower_name = nom_sans_cap.lower()

    # On ignore le mot "salle provisoire" comme type
    is_provisoire = "salle provisoire" in lower_name

    for kw in ROOM_TYPE_KEYWORDS:
        if kw.lower() in lower_name:
            type_salle = kw
            break

    # Détermination du nom normalisé de la salle (clé primaire dans Location)
    if code:
        # Si c'est une "salle provisoire", on unifie toujours sur le code
        # Exemple : "Salle provisoire I23" -> nom = "I23"
        if is_provisoire:
            nom = code
        else:
            # Si on a un type explicite (Séminaire, Auditoire, ...),
            # on ne le remet pas dans le nom => nom = code
            if type_salle is not None:
                nom = code
            else:
                # Cas du style "I21 (C. Babbage & A. Lovelace)"
                # => on garde le libellé complet qui est plus parlant
                nom = nom_sans_cap
    else:
        # Pas de code détecté : on garde le nom brut sans la partie capacité
        nom = nom_sans_cap

    # Recherche / création dans la table Location
    loc = db.get(Location, nom)
    if not loc:
        # Adapter le nom de l'attribut pour le type en fonction de ton modèle
        loc = Location(
            nom=nom,
            capacite=capacite,
            batiment=None,
            type_salle=type_salle, 
        )
        db.add(loc)
        db.flush()
        logger.info(
            f"[Location] créée : nom='{nom}', type_salle='{type_salle}', capacité={capacite}"
        )
    else:
        # Mise à jour éventuelle de la capacité ou du type_salle
        if capacite is not None and (loc.capacite is None or loc.capacite == 0):
            loc.capacite = capacite
            logger.info(f"[Location] capacité mise à jour pour {nom}: {capacite}")
        # Si on a détecté un type et que celui en base est vide, on complète
        if type_salle is not None and getattr(loc, "type_salle", None) in (None, ""):
            loc.type_salle = type_salle
            logger.info(f"[Location] type_salle mis à jour pour {nom}: {type_salle}")

    return loc


def infer_session_type(summary: str, location_raw: Optional[str]) -> SessionTypeEnum:
    """
    Détermine le type de session à partir du SUMMARY et de la salle.
    """
    text = ((summary or "") + " " + (location_raw or "")).lower()
    if "tp" in text or "pool informatique" in text:
        return SessionTypeEnum.TP
    return SessionTypeEnum.CM


# =====================================================================
# 4. Import d'un fichier ICS (sessions, locations, teacher_ues, bloc UE)
# =====================================================================

def import_ics_file(db: Session, ics_path: str) -> None:
    """
    Importe un fichier ICS ADE et met à jour la base de données.

    Exigence demandée :
      - insérer les sessions dans un ordre chronologique croissant

    Problème :
      - cal.walk() parcourt les VEVENT dans l'ordre du fichier ICS,
        qui n'est pas forcément trié par date.
      - ne garder que les sessions à partir de la date du jour

    Solution :
      1) on parcourt tous les VEVENT et on collecte les "évènements valides"
         (ceux pour lesquels on arrive à détecter un code UE existant en DB)
      2) on trie la liste collectée par (start_time, end_time, ue_code) croissant
      3) on insère les sessions dans cet ordre trié
    """
    logger.info(f"=== Import ICS : {ics_path} ===")

    if not os.path.exists(ics_path):
        logger.error(f"Fichier ICS introuvable : {ics_path}")
        return
    
    # Date "d'aujourd'hui" en fuseau Europe/Brussels
    today_brussels = datetime.now(TZ_BRUSSELS).date()

    # Lecture + parsing du calendrier
    with open(ics_path, "r", encoding="utf-8", errors="replace") as f:
        cal = Calendar.from_ical(f.read())

    created = 0
    skipped = 0

    # -------------------------------------------------------
    # 1) Phase COLLECTE : on met les évènements dans une liste
    # -------------------------------------------------------
    # Chaque entrée contiendra toutes les infos nécessaires pour créer une session,
    # de façon à pouvoir trier ensuite proprement.
    events_to_insert = []

    for component in cal.walk():
        if component.name != "VEVENT":
            continue

        dtstart = component.get("DTSTART").dt
        dtend = component.get("DTEND").dt
        summary = str(component.get("SUMMARY", "")).strip()
        loc_prop = component.get("LOCATION")
        location_raw = str(loc_prop).strip() if loc_prop is not None else ""


        desc_prop = component.get("DESCRIPTION")
        description_raw = str(desc_prop) if desc_prop is not None else ""

        assert dtstart is not None and dtend is not None, "DTSTART/DTEND manquants"

        # =========================
        # Normalisation des dates
        # =========================
        # But :
        # - obtenir une datetime locale Brussels
        # - puis stocker en DB un datetime "naïf" (sans tzinfo)
        #
        # Cas 1 : dtstart/dtend ont tzinfo => astimezone(TZ_BRUSSELS)
        # Cas 2 : dtstart/dtend "floating" => on assume déjà en heure locale Brussels
        if isinstance(dtstart, datetime):
            dtstart_local = dtstart.astimezone(TZ_BRUSSELS) if dtstart.tzinfo else dtstart.replace(tzinfo=TZ_BRUSSELS)
        else:
            # dtstart est une date (rare) : on crée une datetime minuit (à Bruxelles)
            dtstart_local = datetime(dtstart.year, dtstart.month, dtstart.day, tzinfo=TZ_BRUSSELS)

        if isinstance(dtend, datetime):
            dtend_local = dtend.astimezone(TZ_BRUSSELS) if dtend.tzinfo else dtend.replace(tzinfo=TZ_BRUSSELS)
        else:
            dtend_local = datetime(dtend.year, dtend.month, dtend.day, tzinfo=TZ_BRUSSELS)

        # En DB : datetimes naïfs
        start_naive = dtstart_local.replace(tzinfo=None)
        end_naive = dtend_local.replace(tzinfo=None)

        assert end_naive > start_naive, "DTEND doit être > DTSTART"

        # Filtre : on ne garde que les sessions à partir d'aujourd'hui
        if start_naive.date() < today_brussels:
            logger.info(
                f"[Skip passé] Session du {start_naive.date()} ignorée "
                f"(avant {today_brussels})"
            )
            skipped += 1
            continue

        seconds = Decimal((end_naive - start_naive).total_seconds())
        duree_heures = (seconds / Decimal("3600")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


        # =========================
        # Extraction groupe + UE
        # =========================
        groupe, ue_code = parse_description(description_raw, summary=summary)

        logger.info(
            f"EVENT: summary='{summary}', location='{location_raw}', "
            f"start={start_naive}, ue_code={ue_code}, groupe={groupe}"
        )

        # Si on ne détecte pas de code UE : on skip l'évènement
        if not ue_code:
            logger.warning(f"[Skip] aucun code UE détecté pour SUMMARY='{summary}'.")
            skipped += 1
            continue

        # Vérification format code
        assert UE_CODE_RE.match(ue_code), f"Code UE inattendu : {ue_code}"

        # On exige que l'UE soit déjà en base
        ue = db.get(UE, ue_code)
        if not ue:
            logger.warning(f"[Skip] UE '{ue_code}' inexistante dans la table ues.")
            skipped += 1
            continue

        # On stocke tout ce qu'il faut pour l'insertion ultérieure
        events_to_insert.append(
            {
                "ue": ue,
                "ue_code_raw": ue_code,      # code détecté dans l'ICS (normalement = ue.code)
                "summary": summary,
                "location_raw": location_raw,
                "groupe": groupe,
                "start_naive": start_naive,
                "end_naive": end_naive,
                "duree_heures": duree_heures,
            }
        )

    # -------------------------------------------------------
    # 2) Phase TRI : tri chronologique croissant
    # -------------------------------------------------------
    # Critères :
    #   1) start_time croissant
    #   2) end_time croissant (tie-breaker)
    #   3) ue_code (tie-breaker pour stabilité)
    events_to_insert.sort(
        key=lambda e: (e["start_naive"], e["end_naive"], e["ue_code_raw"])
    )

    # -------------------------------------------------------
    # 3) Phase INSERTION : insertion dans l'ordre trié
    # -------------------------------------------------------
    for ev in events_to_insert:
        ue = ev["ue"]
        ue_code = ev["ue_code_raw"]
        summary = ev["summary"]
        location_raw = ev["location_raw"]
        groupe = ev["groupe"]
        start_naive = ev["start_naive"]
        end_naive = ev["end_naive"]
        duree_heures = ev["duree_heures"]

        # Mise à jour éventuelle du bloc de l'UE (si vide)
        bloc_label = infer_bloc_label(groupe, ue_code)
        if bloc_label and not ue.bloc:
            ue.bloc = bloc_label
            logger.info(f"[UE] bloc mis à jour pour {ue.code} -> '{bloc_label}'")

        # Récupérer / créer la salle
        is_dist = is_distance_location(location_raw)
        location = None if is_dist else get_or_create_location(db, location_raw)
        loc_nom_session = None if is_dist else (location.nom if location else None)


        # Déterminer CM/TP selon summary + location
        session_type = infer_session_type(summary, location_raw)

        # Préparation des valeurs pour les champs jour / heures
        jour_date = start_naive.date()                   
        start_time_only = start_naive.time()            # ex: 18:00:00
        end_time_only = end_naive.time()                # ex: 20:00:00

        # Détection de doublon (mêmes champs clés)
        filters = [
            SessionModel.ue_code == ue.code,
            SessionModel.jour == jour_date,
            SessionModel.is_distance == is_dist,
            SessionModel.start_time == start_time_only,
            SessionModel.end_time == end_time_only,
        ]

        if loc_nom_session is None:
            filters.append(SessionModel.location_nom.is_(None))  # IS NULL
        else:
            filters.append(SessionModel.location_nom == loc_nom_session)

        existing = db.query(SessionModel).filter(*filters).first()

        if existing:
            logger.info(
                f"[Skip existant] Session déjà présente pour "
                f"{location.nom if location else 'NULL'} "
                f"{jour_date} {start_time_only}–{end_time_only}"
            )
            continue

        # Création + insertion de la session
        session_obj = SessionModel(
            ue_code=ue.code,
            prof_matricule=None,
            is_distance=is_dist,  
            location_nom=loc_nom_session,
            session_type=session_type,
            jour=start_naive.date(),
            start_time=start_time_only,     # time(18, 0, 0)
            end_time=end_time_only,         # time(20, 0, 0)
            duree_heures=duree_heures,
            groupe=groupe,
        )

        db.add(session_obj)
        created += 1

    logger.info(
        f"=== Fin import {ics_path} : {created} sessions créées, {skipped} évènements ignorés ==="
    )


# =====================================================================
# 5. Insertion des UEs à partir de UES_DATA
# =====================================================================

def insert_ues(session: Session) -> None:
    """
    Insère en base toutes les UEs définies dans UES_DATA.

    Exigence demandée :
      - insérer les UEs "par bloc ascendant" (BLOC 1 -> BLOC 2 -> BLOC 3 -> MASTER 60)

    Implémentation :
      - on trie d'abord la liste UES_DATA sur :
          1) bloc (numérique) croissant
          2) quadri croissant
          3) code (pour stabiliser l'ordre et obtenir un résultat reproductible)
      - puis on insère chaque UE si elle n'existe pas déjà.
    """

    # Sanity check : aucun code ne doit être dupliqué dans UES_DATA
    codes = [ue["code"] for ue in UES_DATA]
    assert len(codes) == len(set(codes)), "Codes UE dupliqués dans UES_DATA"

    # ----------------------------
    # Tri des UEs par bloc ascendant
    # ----------------------------
    # On veut :
    #   bloc: 1,2,3,4
    #   puis quadri: 1,2
    #   puis code: pour stabiliser l'ordre
    #
    # Note :
    # - le 999 est une valeur de secours si une clé est absente (ne devrait pas arriver ici)
    # - int(...) garantit un tri numérique correct
    ues_sorted = sorted(
        UES_DATA,
        key=lambda d: (
            int(d.get("bloc", 999)),
            int(d.get("quadri", 999)),
            str(d.get("code", "")),
        ),
    )

    # ----------------------------
    # Insertion en DB
    # ----------------------------
    for ue_data in ues_sorted:
        code = ue_data["code"]

        # Si l'UE existe déjà (même code PK), on ignore
        existing_ue = session.get(UE, code)
        if existing_ue:
            logger.info(f"[SKIP] UE {code} existe déjà.")
            continue

        # Conversion du bloc numérique (1..4) vers le libellé String ("BLOC 1 HD", ...)
        bloc_num = ue_data.get("bloc")
        bloc_label = bloc_num_to_label(bloc_num)

        # Création de l'objet UE
        ue = UE(
            code=code,
            nom=ue_data.get("nom"),
            credits=ue_data.get("credits"),
            bloc=bloc_label,
            quadri=ue_data.get("quadri"),
            nb_heures_cm=ue_data.get("nb_heures_cm"),
            nb_heures_tp=ue_data.get("nb_heures_tp"),
        )

        session.add(ue)
        logger.info(f"[ADD] UE {code} ajoutée avec bloc='{bloc_label}'.")


# =====================================================================
# 6. Point d'entrée principal
# =====================================================================

def main() -> None:
    """
    Fonction principale appelée si on exécute le fichier directement.
    """
    BASE_DIR = Path(__file__).resolve().parent
    ics_files = [
        str(BASE_DIR / "ADE_FILES" / "ADECal_bloc1.ics"),
        str(BASE_DIR / "ADE_FILES" / "ADECal_bloc2.ics"),
        str(BASE_DIR / "ADE_FILES" / "ADECal_bloc3.ics"),
        str(BASE_DIR / "ADE_FILES" / "ADECal_master60.ics"),
    ]

    with Session(engine) as session:
        try:
            insert_admin(session)
            insert_ues(session)
            session.flush()

            for ics_path in ics_files:
                import_ics_file(session, ics_path)

            session.commit()
            logger.info("Insertion des UEs + import ICS terminés avec succès.")
        except Exception as e:
            session.rollback()
            logger.exception(f"Erreur lors de l'initialisation de la BDD : {e}")


if __name__ == "__main__":
    main()
