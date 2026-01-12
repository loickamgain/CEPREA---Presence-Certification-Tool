"""
Script d'initialisation de la table UEs (matières) pour le projet CEPREA.
Lancez depuis la racine backend avec : (venv) python insert_db.py
"""

from sqlalchemy.orm import Session
from app.schema.models import UE 
from app.database.database import engine  

# ================================================================
# 1. Données des UEs (blocs 1, 2, 3 et Master 60)
# ================================================================

UES_DATA = [
    # ============================================================
    # ======================= BLOC 1 =============================
    # ============================================================
    {
        "code": "IHDCB131",
        "nom": "Programmation 1",
        "credits": 10,
        "bloc": 1,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },
    {
        "code": "IHDCB132",
        "nom": "Programmation 2",
        "credits": 10,
        "bloc": 1,
        "quadri": 2,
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

    # ===== Bloc 1 - Mathématiques =====
    {
        "code": "IHDCB121",
        "nom": "Mathématiques pour l'informatique (1e partie)",
        "credits": 10,
        "bloc": 1,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },

    # ===== Bloc 1 - Sciences et techniques =====
    {
        "code": "IHDCB142",
        "nom": "Fonctions et concepts des ordinateurs",
        "credits": 10,
        "bloc": 1,
        "quadri": 1,
        "nb_heures_cm": 30.0,
        "nb_heures_tp": 30.0,
    },

    # ===== Bloc 1 - Sciences humaines et économiques =====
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

    # ===== Bloc 1 - Langues =====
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

    # ===== Bloc 2 - Informatique =====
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

    # ===== Bloc 2 - Mathématiques =====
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

    # ===== Bloc 2 - Sciences humaines et économiques =====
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

    # ===== Bloc 3 - Informatique =====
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
        "nb_heures_tp": 15.0,  # heures d'exercices sur Q2 regroupées ici
    },
# ============================================================
# ======================= MASTER 60 ==========================
# ============================================================

    # ----- Tronc commun -----
    {
        "code": "IHDCM037",
        "nom": "Machine learning",
        "credits": 3,
        "bloc": 4,          # Master 60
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
        "quadri": 2,        # ou 1, c'est surtout symbolique ici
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


# ================================================================
# 2. Fonction d'insertion
# ================================================================

def insert_ues(session: Session) -> None:
    """
    Insère les UEs définies dans UES_DATA dans la table ues.
    Si une UE (même code) existe déjà, elle est ignorée.
    """
    for ue_data in UES_DATA:
        code = ue_data["code"]

        # Vérifier si l'UE existe déjà (code = PK)
        existing_ue = session.get(UE, code)
        if existing_ue:
            print(f"[SKIP] UE {code} existe déjà.")
            continue

        ue = UE(
            code=code,
            nom=ue_data.get("nom"),
            credits=ue_data.get("credits"),
            bloc=ue_data.get("bloc"),
            quadri=ue_data.get("quadri"),
            nb_heures_cm=ue_data.get("nb_heures_cm"),
            nb_heures_tp=ue_data.get("nb_heures_tp"),
        )

        session.add(ue)
        print(f"[ADD] UE {code} ajoutée.")


# ================================================================
# 3. Point d'entrée
# ================================================================

def main() -> None:
    # SQLAlchemy 2.x : on passe directement l'engine à Session
    with Session(engine) as session:
        insert_ues(session)
        session.commit()
        print("Insertion des UEs terminée avec succès.")


if __name__ == "__main__":
    main()
