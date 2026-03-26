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

```

---

## ▶️ Exécution locale

### Backend

Depuis la racine du projet :

```bash
cd project/backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

API disponible sur `http://localhost:8000` et documentation sur `http://localhost:8000/docs`.

### Frontend web

```bash
cd project/frontend_web
npm ci
npm run start
npm run dev
```

### Frontend mobile

```bash
cd project/frontend_mobile
npm ci
npm run start
npx expo start --clear
```

---

## 🐳 Docker

### Développement

Depuis `project/` :

```bash
docker compose up --build
```

Services principaux :
- Frontend web : `http://localhost:3000`
- API : `http://localhost:8000/docs`
- Adminer : `http://localhost:8080`

Pour le frontend mobile sur téléphone réel, exportez `EXPO_PUBLIC_API_BASE_URL=http://<IP_DE_VOTRE_MACHINE>:8000/api` avant `docker compose up` afin que l'application puisse joindre l'API depuis le réseau local.

### Production

Depuis `project/` :

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Frontend web disponible sur `http://localhost/` avec proxy API via `/api`.

---

## ✅ Tests automatisés

Une suite de tests backend est fournie dans `tests/` avec deux catégories :
- `unit` : logique métier isolée
- `regression` : comportements critiques déjà validés

Commandes à exécuter depuis la racine du repository :

```bash
npm test
npm run test:unit
npm run test:regression
```

Équivalent direct sans `npm` :

```bash
python -m pytest
python -m pytest -m unit
python -m pytest -m regression
```
