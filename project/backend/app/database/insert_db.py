"""
Script d'initialisation de la base CEPREA :
  0) Insertion de l'administrateur (User ADMIN180302)
  1) Insertion des UEs (matières) dans la table 'ues'
  2) Import des calendriers ADE (.ics) pour créer :
       - locations (salles)
       - sessions (créneaux de cours)
       - teacher_ues (liens prof-UE)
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
from typing import List, Tuple, Optional  # annotations de type (lisibilité)
from pathlib import Path  # pour gérer les chemins de fichiers

from zoneinfo import ZoneInfo   # pour gérer le fuseau horaire (Europe/Brussels)

# =========================
# Librairies externes
# =========================
from icalendar import Calendar  # pour parser les fichiers .ics (pip install icalendar)
from passlib.hash import pbkdf2_sha256 as bcrypt # pour hasher le mot de passe admin

# =========================
# SQLAlchemy (ORM)
# =========================
from sqlalchemy.orm import Session  # objet Session pour manipuler la BDD
from sqlalchemy import or_          # pour faire des filtres OR dans les requêtes

# =========================
# Modèles applicatifs
# =========================
from app.schema.models import (
    UE,                 # table des Unités d'enseignement (matières)
    Location,           # table des salles
    Session as SessionModel,  # table des sessions de cours (renommée pour éviter conflit avec sqlalchemy.orm.Session)
    TeacherUE,          # table des liens prof-UE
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
# Exemple de formats acceptés :
#   - IHDCB132
#   - INFOB125
#   - ICDLB195
#   - IHDCM031
#   - INFOM112
# => 4 à 6 lettres majuscules + 3 chiffres
UE_CODE_RE = re.compile(r"\b([A-Z]{4,6}\d{3})\b")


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
    admin_password_hash = bcrypt.hash(admin_password_clair)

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

    Mappage :
      1 -> "BLOC 1 HD"
      2 -> "BLOC 2 HD"
      3 -> "BLOC 3 HD"
      4 -> "MASTER 60 HD"

    Si un bloc inconnu est fourni, on lève une AssertionError
    (mieux vaut planter en dev que remplir la base avec une valeur invalide).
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

    Exemples de lignes possibles :
      - "1BLOCHD"
      - "1BLOC-informatique(HD)"
      - "BLOC 1-ING-MI"
      - "MA60-informatique (HD)"
      - "Groupe Bioinfo"

    Stratégie :
      - on récupère toutes les lignes qui contiennent "BLOC", "MA60" ou "GROUPE"
      - si possible, on préfère celles qui commencent par un chiffre ou "MA60"
      - sinon, on prend la première candidate.

    Retour :
      - la ligne retenue (string) ou None si rien trouvé.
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


def extract_ue_code_and_line(lines: List[str]) -> Tuple[Optional[str], Optional[str]]:
    """
    Parcourt les lignes de DESCRIPTION à la recherche d'un code UE.

    On utilise la regex UE_CODE_RE pour trouver un motif du type
    IHDCB132, INFOB125, IHDCM031, etc.

    Retour :
      - code_ue : string ex. "IHDCB132"
      - ligne_complete : ex. "IHDCB132 Programmation 2"
      - (None, None) si rien n'est trouvé.
    """
    for line in lines:
        compact = line.replace(" ", "")
        m = UE_CODE_RE.search(compact)
        if m:
            code = m.group(1)
            return code, line.strip()
    return None, None


def extract_teacher_names(lines: List[str]) -> List[str]:
    """
    Extrait la liste des noms de profs à partir des lignes de DESCRIPTION.

    On élimine :
      - les lignes de métadonnées ADE (contenant "EXPORT", "UNITÉ D'ENSEIGNEMENT...")
      - les lignes de groupe / bloc (BLOC, MA60, Groupe Bioinfo)
      - les identifiants numériques ADE (ex. 1636362773098)
      - la ligne contenant le code UE (déjà prise en compte par ailleurs)

    Ce qui reste est supposé être des noms de professeurs.
    """
    teachers: List[str] = []

    for line in lines:
        l = line.strip()
        if not l:
            continue

        upper = l.upper()

        # Métadonnées à ignorer
        if "EXPORT" in upper:
            continue
        if "UNITÉ D'ENSEIGNEMENT SUPPLÉMENTAIRE".upper() in upper:
            continue

        # Lignes de groupe / bloc à ignorer
        if "BLOC" in upper or "MA60" in upper or "GROUPE" in upper:
            continue

        # ID numérique ADE (tombe souvent sur une seule ligne, ex. 1636362773098)
        # On ignore si on voit des chiffres et que ce n'est pas un code UE
        if any(ch.isdigit() for ch in l) and not UE_CODE_RE.search(l.replace(" ", "")):
            continue

        # Lignes contenant déjà le code UE à ignorer (car traitées plus haut)
        if UE_CODE_RE.search(l.replace(" ", "")):
            continue

        # Si on arrive ici, on considère que c'est un nom de prof
        teachers.append(l)

    return teachers


def parse_description(raw_description: str):
    """
    Transforme la DESCRIPTION ICS brute en informations structurées :

      - groupe : ligne représentant le groupe / bloc (ex. "1BLOCHD")
      - ue_code : code UE (ex. "IHDCB132")
      - ue_line : ligne d'UE complète (ex. "IHDCB132 Programmation 2")
      - teacher_names : liste de noms de profs

    Cette fonction sert de point d'entrée principal pour analyser
    la DESCRIPTION fournie par ADE.
    """
    # Sanity check : on s'assure que DESCRIPTION est bien une string
    assert isinstance(raw_description, str), "DESCRIPTION doit être une string"

    # On découpe en lignes, on enlève les vides, et on strip les espaces
    lines = [l.strip() for l in raw_description.splitlines() if l.strip()]

    groupe = extract_group(lines)
    ue_code, ue_line = extract_ue_code_and_line(lines)
    teacher_names = extract_teacher_names(lines)

    # Si on trouve des profs mais pas de code UE, c'est suspect -> warning
    if teacher_names and ue_code is None:
        logger.warning(
            f"[parse_description] profs trouvés mais aucun code UE détecté. "
            f"Lignes = {lines}"
        )

    return groupe, ue_code, ue_line, teacher_names


def infer_bloc_label(groupe: Optional[str], ue_code: str) -> Optional[str]:
    """
    Déduit le libellé de bloc (String) à partir :

      - de la ligne de groupe / bloc (ex. "1BLOCHD", "MA60-informatique (HD)")
      - du code UE (permet de repérer IHDCM/INFOM = master)

    Valeurs retournées possibles :
      - "BLOC 1 HD"
      - "BLOC 2 HD"
      - "BLOC 3 HD"
      - "MASTER 60 HD"
      - None si rien n'est détecté
    """
    assert isinstance(ue_code, str) and ue_code, "ue_code doit être une string non vide"

    g = (groupe or "").upper().replace(" ", "")
    code = ue_code.upper()

    # Master 60 :
    #  - si la ligne contient "MA60"
    #  - ou si le code UE commence par IHDCM / INFOM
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

def get_or_create_location(db: Session, location_raw: Optional[str]) -> Optional[Location]:
    """
    Construit / récupère une Location (salle) à partir de la chaine LOCATION
    présente dans l'évènement ICS.

    Exemples de LOCATION :
      - "Salle académique (4ème étage) - 42 pl"
      - "I33 Séminaire - 50 pl"
      - "A DISTANCE - TEAMS"
      - "I31 Séminaire - 50 pl,I32 Séminaire - 50 pl" (Machine Learning exam)

    Stratégie :
      - si plusieurs salles séparées par des virgules, on ne garde que la première,
      - on sépare sur " - " pour extraire le nom et éventuellement la capacité,
      - on met la colonne "batiment" à None (non obligatoire dans ton modèle),
      - si la salle existe déjà, on la réutilise, sinon on la crée.
    """
    if not location_raw:
        # Aucune information de salle -> on ne crée rien
        return None

    # On normalise : ADE échappe les virgules avec "\," -> on les remplace
    loc_str = location_raw.strip().replace("\\,", ",")

    # Si plusieurs salles sont listées, on garde seulement la première
    if "," in loc_str:
        loc_str = loc_str.split(",", 1)[0].strip()

    nom = loc_str   # par défaut, le nom complet
    capacite = None

    # Format très fréquent : "XYZ - 42 pl"
    if " - " in loc_str:
        name_part, cap_part = loc_str.rsplit(" - ", 1)
        nom = name_part.strip()

        # On tente d'extraire un entier dans la partie capacité
        m = re.search(r"(\d+)", cap_part)
        if m:
            capacite = int(m.group(1))

    # On regarde si une Location existe déjà avec ce nom (PK = nom)
    loc = db.get(Location, nom)
    if not loc:
        # Création de la salle
        loc = Location(nom=nom, capacite=capacite, batiment=None)
        db.add(loc)
        db.flush()  # flush pour obtenir la salle en BDD immédiatement
        logger.info(f"[Location] créée : {nom} (capacité={capacite})")
    else:
        # Si la capacité n'était pas connue en BDD mais est présente dans l'ICS,
        # on met à jour la BDD pour enrichir les données.
        if capacite is not None and (loc.capacite is None or loc.capacite == 0):
            loc.capacite = capacite
            logger.info(f"[Location] capacité mise à jour pour {nom}: {capacite}")

    return loc


def resolve_teachers(db: Session, teacher_names: List[str]) -> List[User]:
    """
    Pour chaque nom de prof trouvé dans la DESCRIPTION,
    on cherche le User correspondant en BDD, avec le rôle PROFESSEUR.

    Si un nom ne correspond à aucun User, on log un warning mais
    on continue l'import pour les autres profs.
    """
    teachers: List[User] = []

    for name in teacher_names:
        user = (
            db.query(User)
            .filter(User.nom == name, User.role == RoleEnum.PROFESSEUR)
            .first()
        )
        if not user:
            logger.warning(
                f"[Prof] Aucun User.PROFESSEUR trouvé pour nom='{name}'. "
                f"(Vérifie la table users ou ajoute un mapping explicite.)"
            )
            continue
        teachers.append(user)

    return teachers


def ensure_teacher_ue_links(db: Session, teachers: List[User], ue: UE) -> None:
    """
    Crée les liens dans la table teacher_ues entre chaque professeur
    et l'UE donnée.

    On vérifie d'abord si le lien n'existe pas déjà, afin d'éviter
    les doublons (la clé est probablement (user_matricule, ue_code)).
    """
    for teacher in teachers:
        exists = (
            db.query(TeacherUE)
            .filter(
                TeacherUE.user_matricule == teacher.matricule,
                TeacherUE.ue_code == ue.code,
            )
            .first()
        )
        if not exists:
            db.add(TeacherUE(user_matricule=teacher.matricule, ue_code=ue.code))
            logger.info(
                f"[TeacherUE] lien créé : {teacher.matricule} <-> {ue.code}"
            )


def infer_session_type(summary: str, location_raw: Optional[str]) -> SessionTypeEnum:
    """
    Détermine le type de session à partir :
      - du SUMMARY (titre de l'évènement),
      - de la salle.

    Règle simple :
      - si le texte contient "tp" ou "pool informatique" => TP
      - sinon => CM

    C'est une heuristique, mais suffisante pour la distinction CM/TP.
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
    Importe un fichier ICS donné (ADE) et met à jour la base de données :

      - crée / met à jour les salles (Location),
      - met à jour UE.bloc (String) si elle est encore vide,
      - crée les liens teacher_ues (prof-UE),
      - crée les sessions (SessionModel) si elles n'existent pas encore
        pour un même créneau et une même salle.
    """
    logger.info(f"=== Import ICS : {ics_path} ===")

    # Vérifie que le fichier existe physiquement
    if not os.path.exists(ics_path):
        logger.error(f"Fichier ICS introuvable : {ics_path}")
        return

    # Ouverture et parsing du fichier ICS avec la lib 'icalendar'
    with open(ics_path, "r", encoding="utf-8") as f:
        cal = Calendar.from_ical(f.read())

    created = 0  # compteur de sessions créées
    skipped = 0  # compteur d'évènements ignorés

    # La méthode walk() parcourt tous les composants ICS (VEVENT, VTIMEZONE, etc.)
    for component in cal.walk():
        if component.name != "VEVENT":
            # On ignore tout ce qui n'est pas un évènement de calendrier
            continue

        # On récupère les champs standard ICS
        dtstart = component.get("DTSTART").dt
        dtend = component.get("DTEND").dt
        summary = str(component.get("SUMMARY", "")).strip()
        location_raw = str(component.get("LOCATION", "")).strip()
        description_raw = str(component.get("DESCRIPTION", ""))

        # On vérifie qu'on a bien des dates de début et de fin
        assert dtstart is not None and dtend is not None, "DTSTART/DTEND manquants"

        # Normalisation des dates vers le fuseau Europe/Brussels
        if isinstance(dtstart, datetime):
            # Si l'objet datetime est déjà aware (avec tzinfo), on convertit
            if dtstart.tzinfo is not None:
                dtstart_local = dtstart.astimezone(TZ_BRUSSELS)
            else:
                # Sinon, on suppose que c'est déjà en UTC et on lui met TZ_BRUSSELS
                dtstart_local = dtstart.replace(tzinfo=TZ_BRUSSELS)
        else:
            # Cas (rare) où on aurait une date pure sans heure
            dtstart_local = datetime(
                dtstart.year, dtstart.month, dtstart.day, tzinfo=TZ_BRUSSELS
            )

        if isinstance(dtend, datetime):
            if dtend.tzinfo is not None:
                dtend_local = dtend.astimezone(TZ_BRUSSELS)
            else:
                dtend_local = dtend.replace(tzinfo=TZ_BRUSSELS)
        else:
            dtend_local = datetime(
                dtend.year, dtend.month, dtend.day, tzinfo=TZ_BRUSSELS
            )

        # Dans ta BDD, tu utilises des DateTime "naïfs" (sans tzinfo),
        # donc on enlève le fuseau avant insertion.
        start_naive = dtstart_local.replace(tzinfo=None)
        end_naive = dtend_local.replace(tzinfo=None)

        # Sanity check : la fin doit être après le début
        assert end_naive > start_naive, "DTEND doit être > DTSTART"

        # Durée du créneau en heures (float)
        duree_heures = (end_naive - start_naive).total_seconds() / 3600.0

        # Analyse de la DESCRIPTION pour en extraire :
        #   - le groupe,
        #   - le code UE,
        #   - les noms des profs.
        groupe, ue_code, ue_line, teacher_names = parse_description(description_raw)

        logger.info(
            f"EVENT: summary='{summary}', location='{location_raw}', "
            f"start={start_naive}, ue_code={ue_code}, groupe={groupe}, "
            f"teachers={teacher_names}"
        )

        # Si aucun code UE détecté -> impossible de lier l'évènement à un cours -> skip
        if not ue_code:
            logger.warning(f"[Skip] aucun code UE détecté pour SUMMARY='{summary}'.")
            skipped += 1
            continue

        # Vérification que le code UE a un format attendu
        assert UE_CODE_RE.match(ue_code), f"Code UE inattendu : {ue_code}"

        # On récupère l'UE correspondante dans la BDD (elle doit déjà exister)
        ue = db.get(UE, ue_code)
        if not ue:
            logger.warning(f"[Skip] UE '{ue_code}' inexistante dans la table ues.")
            skipped += 1
            continue

        # On essaie de déduire un libellé de bloc à partir des infos ADE.
        # Si on trouve quelque chose et que ue.bloc est encore vide,
        # on le remplit (ex. "BLOC 1 HD", "MASTER 60 HD").
        bloc_label = infer_bloc_label(groupe, ue_code)
        if bloc_label and not ue.bloc:
            ue.bloc = bloc_label
            logger.info(f"[UE] bloc mis à jour pour {ue.code} -> '{bloc_label}'")

        # Gestion de la salle (Location)
        location = get_or_create_location(db, location_raw)

        # Résolution des profs (noms -> User)
        teachers = resolve_teachers(db, teacher_names)
        if not teachers:
            # Si aucun prof ne correspond, on préfère skip la session
            logger.warning(
                f"[Skip Session] aucun prof résolu pour UE={ue_code}, SUMMARY='{summary}'."
            )
            skipped += 1
            continue

        # Prof "principal" : on prend le premier de la liste
        professeur = teachers[0]
        # On s'assure que les liens teacher_ues existent pour tous les profs trouvés
        ensure_teacher_ue_links(db, teachers, ue)

        # Détermination du type de session (CM / TP)
        session_type = infer_session_type(summary, location_raw)

        # On évite de créer des doublons :
        #   - même salle
        #   - même start_time
        #   - même end_time
        existing = (
            db.query(SessionModel)
            .filter(
                SessionModel.location_nom == (location.nom if location else None),
                SessionModel.start_time == start_naive,
                SessionModel.end_time == end_naive,
            )
            .first()
        )
        if existing:
            logger.info(
                f"[Skip existant] Session déjà présente pour "
                f"{location.nom if location else 'NULL'} "
                f"{start_naive}–{end_naive}"
            )
            continue

        # Création de l'objet SessionModel correspondant au créneau de cours
        session_obj = SessionModel(
            ue_code=ue.code,
            prof_matricule=professeur.matricule,
            location_nom=location.nom if location else None,
            session_type=session_type,
            jour=start_naive.date(),
            start_time=start_naive,
            end_time=end_naive,
            duree_heures=duree_heures,
            groupe=groupe,
        )

        # Ajoute la session à la session SQLAlchemy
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

    Règles :
      - Si une UE existe déjà (même code = PK), on la saute (on ne la modifie pas).
      - Le champ 'bloc' stocké dans la BDD est une String :
          -> on convertit ici le bloc numérique de UES_DATA via bloc_num_to_label.

    Cette fonction doit être appelée AVANT l'import ICS,
    pour que les UEs existent déjà lors du parsing des calendriers.
    """
    # Sanity check : les codes UE doivent être uniques dans UES_DATA
    codes = [ue["code"] for ue in UES_DATA]
    assert len(codes) == len(set(codes)), "Codes UE dupliqués dans UES_DATA"

    for ue_data in UES_DATA:
        code = ue_data["code"]

        # On regarde si l'UE existe déjà (la clé primaire est 'code')
        existing_ue = session.get(UE, code)
        if existing_ue:
            logger.info(f"[SKIP] UE {code} existe déjà.")
            continue

        # Conversion bloc numérique -> String (ex. 1 -> "BLOC 1 HD")
        bloc_num = ue_data.get("bloc")
        bloc_label = bloc_num_to_label(bloc_num)

        # Création de l'objet UE correspondant
        ue = UE(
            code=code,
            nom=ue_data.get("nom"),
            credits=ue_data.get("credits"),
            bloc=bloc_label,  # String stockée dans la colonne UE.bloc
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

    Étapes :
      1) Création d'une session SQLAlchemy (connexion à la BDD)
      2) Insertion des UEs (UES_DATA) dans la table 'ues'
      3) Import des calendriers ADE (.ics) pour blocs 1,2,3 & master 60
      4) Commit de la transaction si tout s'est bien passé
      5) Rollback et log de l'erreur en cas d'exception
    """
    # Liste des fichiers ICS à importer.
    # Chemins relatifs à la racine du backend.
    BASE_DIR = Path(__file__).resolve().parent
    ics_files = [
    BASE_DIR / "ADE_FILES" / "ADECal_bloc1.ics",
    BASE_DIR / "ADE_FILES" / "ADECal_bloc2.ics",
    BASE_DIR / "ADE_FILES" / "ADECal_bloc3.ics",
    BASE_DIR / "ADE_FILES" / "ADECal_master60.ics",
]


    # Création d'une session SQLAlchemy liée au moteur (MySQL)
    with Session(engine) as session:
        try:
            # Étape 1 : insertion de l'admin 
            insert_admin(session)
            
            # Étape 2 : insertion des UEs
            insert_ues(session)

            # On flush les UEs pour s'assurer qu'elles existent bien en BDD
            # avant de traiter les ICS (qui doivent les référencer).
            session.flush()

            # Étape 3 : import des calendriers ADE
            for ics_path in ics_files:
                import_ics_file(session, ics_path)

            # Si tout est OK, on commit la transaction
            session.commit()
            logger.info("Insertion des UEs + import ICS terminés avec succès.")
        except Exception as e:
            # En cas de problème, on annule toutes les modifications
            session.rollback()
            logger.exception(f"Erreur lors de l'initialisation de la BDD : {e}")


# Point d'entrée si le script est lancé directement
if __name__ == "__main__":
    main()
