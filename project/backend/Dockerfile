# -----------------------------
#  Base Python
# -----------------------------
FROM python:3.12-slim

# Comportement Python/Pip propre en container
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_DEFAULT_TIMEOUT=100

WORKDIR /app

# -----------------------------
#  Dépendances système MySQL
# -----------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    default-libmysqlclient-dev \
    pkg-config \
  && rm -rf /var/lib/apt/lists/*

# -----------------------------
#  Dépendances Python (cache efficace)
# -----------------------------
COPY requirements.txt /app/requirements.txt
RUN python -m pip install --upgrade pip \
  && pip install --no-cache-dir -r /app/requirements.txt

# -----------------------------
#  Code application
# -----------------------------
COPY . /app

# -----------------------------
#  Option "pro" : user non-root
#  (facultatif mais recommandé)
# -----------------------------
RUN useradd -m appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
