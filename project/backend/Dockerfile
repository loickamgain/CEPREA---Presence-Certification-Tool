# -----------------------------
#  Image de base Python
# -----------------------------
FROM python:3.12-slim

# Pas de .pyc + logs sans buffer
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Dossier de travail dans le conteneur
WORKDIR /app

# -----------------------------
#  Installer dépendances système
#  (nécessaires pour MySQL)
# -----------------------------
RUN apt-get update && apt-get install -y \
    build-essential \
    default-libmysqlclient-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

# -----------------------------
#  Installer les dépendances Python
# -----------------------------
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# -----------------------------
#  Copier tout ton code backend
# -----------------------------
COPY . .

# Exposer le port utilisé par Uvicorn
EXPOSE 8000

# -----------------------------
#  Lancement de FastAPI
# -----------------------------
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
