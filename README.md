# INFOB318 – CEPREA

## 📌 Informations générales (template officiel)

### Acronyme  
**CEPREA**

### Titre  
**Outil de Certification de Présence Aux cours**

### Client(s)  
**Jean-Marie Jacquet**

### Étudiant  
**KAMGAIN MEUPIAP Loïc Franck**

> Projet académique réalisé dans le cadre du cours **INFOB318 – Projet informatique**  
> Bachelier en Informatique – Université de Namur

---

## 🧾 Description du projet

Bien que la présence aux cours universitaires ne soit pas strictement obligatoire sur le plan académique, il est souvent nécessaire de pouvoir la **certifier dans un cadre administratif**, par exemple pour l’obtention de congés-éducation.

Les feuilles de présence papier présentent plusieurs limites :
- surcharge administrative,
- facilité de fraude,
- inadaptation aux cours à distance.

Le projet **CEPREA** propose un système informatique simple combinant **technologies web et mobiles**, permettant de **certifier la présence aux cours de manière fiable, sécurisée et traçable**, tant pour l’étudiant que pour le professeur et le secrétariat.

---

## 🎯 Objectifs

- Simplifier la certification administrative des présences.
- Réduire la charge administrative des enseignants.
- Offrir une solution compatible avec les cours à distance.
- Garantir la fiabilité, la sécurité et la traçabilité des données.
- Centraliser les présences, justificatifs et rapports officiels.

---

## 👥 Acteurs et fonctionnalités

### Étudiant
- Consultation des UE et des sessions.
- Validation de la présence via scan de QR code dynamique.
- Consultation de l’historique des présences.
- Dépôt de justificatifs d’absence.

### Professeur
- Consultation des UE enseignées.
- Accès aux sessions importées depuis ADE.
- Génération de QR codes sécurisés par session.
- Consultation et correction des présences.
- Validation ou refus des justificatifs.

### Secrétariat / Administration
- Vue globale des présences.
- Génération de rapports certifiés.
- Exports administratifs.
- Gestion des utilisateurs et des rôles.

---

## 🏗️ Architecture technique

### Backend
- FastAPI (API REST)
- SQLAlchemy 2.0
- MySQL
- Authentification JWT
- Hashage des mots de passe avec bcrypt

### Frontend Web
- JavaScript
- Architecture client web (dossier `frontend_web`)
- Consommation de l’API REST

### Frontend Mobile
- React Native
- Scan de QR code
- Application dédiée aux étudiants

### Données académiques
- Import automatique des calendriers ADE (.ics)
- Création des sessions, salles et liens professeur ↔ UE
- Détection automatique des blocs (BLOC 1, 2, 3, Master 60)

---

## 🚀 Installation et lancement

### Prérequis

- Python ≥ 3.11  
- MySQL  
- Docker & Docker Compose (recommandé)

### Lancement avec Docker

```bash
docker compose up --build

### API disponible
```bash

### Documentation Swagger :
```bash
http://localhost:8000/docs


---

### 🗃️ Initialisation de la base de données

Le script suivant :

- crée l’administrateur,
- insère les UE,
- importe les calendriers ADE.

```bash
docker compose exec api python insert_db.py

---

## 🗂️ Structure du projet

```text
project/
├── backend/
│   ├── alembic/                 # migrations de base de données
│   ├── app/
│   │   ├── core/                # sécurité, dépendances (auth, rôles)
│   │   ├── database/            # configuration DB, engines sync/async
│   │   ├── route/               # routes API par rôle
│   │   │   ├── auth.py
│   │   │   ├── student.py
│   │   │   ├── professor.py
│   │   │   ├── secretariat.py
│   │   │   └── admin.py
│   │   ├── schema/
│   │   │   ├── models.py        # modèles SQLAlchemy
│   │   │   └── schema.py        # schémas Pydantic
│   │   └── main.py              # point d’entrée FastAPI
│   │
│   ├── insert_db.py              # initialisation DB + import ADE
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── alembic.ini
│   └── .env.docker
│
├── frontend_mobile/
│   ├── App.js
│   ├── package.json
│   └── package-lock.json
│
├── frontend_web/
│   ├── src/
│   ├── Dockerfile
│   ├── package.json
│   └── package-lock.json
│
├── static/
├── templates/
├── tests/
├── utilitaires/
├── commande.txt
│
├── docker-compose.yml
├── README.md
├── README.txt
├── LICENSE
└── .gitignore

---
