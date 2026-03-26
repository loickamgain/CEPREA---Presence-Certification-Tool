# app/core/security.py
"""
Sécurité CEPREA : gestion des mots de passe, JWT, et SessionCode (anti-fraude).
"""

# ============================================================
# Standard library
# ============================================================
import hmac
import hashlib
import os
from datetime import datetime, timedelta, timezone
from re import sub
from typing import Optional

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.hash import pbkdf2_sha256
from pydantic import BaseModel
from sqlalchemy.orm import Session

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Application models
# ============================================================
from app.schema.models import (
    JustificationDocument,
    Presence,
    PresenceStatusEnum,
    RoleEnum,
    Session,
    SessionCode,
    UE,
    User,
    UserStatusEnum,
    utcnow,
)

# =====================================================
# CONFIGURATION JWT
# =====================================================

# ATTENTION : à changer en production via les variables d'environnement
JWT_SECRET = os.getenv("JWT_SECRET", "CHANGE_ME_IN_PRODUCTION")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))  # 8h

# Le tokenUrl doit pointer vers le endpoint /auth/login AVEC le préfixe /api
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


class Token(BaseModel):
    """
    Modèle de réponse standard pour un token JWT.
    """
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    """
    Données minimales extraites du JWT.
    """
    matricule: str
    role: RoleEnum


# =====================================================
# GESTION DES MOTS DE PASSE
# =====================================================

def verify_password(plain_password: str, password_hash: str) -> bool:
    """
    Vérifie qu'un mot de passe en clair correspond au hash stocké en base.

    Invariant :
      - les deux paramètres doivent être des chaînes non vides.
    """
    if not isinstance(plain_password, str) or not plain_password:
        return False
    if not isinstance(password_hash, str) or not password_hash:
        return False
    return pbkdf2_sha256.verify(plain_password, password_hash)

def get_password_hash(password: str) -> str:
    """
    Retourne le hash pbkdf2_sha256 du mot de passe.

    Invariant :
      - le mot de passe doit être une chaîne non vide.
    """
    if not isinstance(password, str) or not password:
        raise ValueError("password doit être une chaîne non vide")
    return pbkdf2_sha256.hash(password)



# =====================================================
# JWT
# =====================================================

def create_access_token(
    data: dict,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """
    Crée un JWT signé contenant au minimum :
      - sub : matricule utilisateur
      - role : rôle métier (RoleEnum.value)

    Invariants :
      - data["sub"] : matricule (str)
      - data["role"] : RoleEnum.value
    """
    sub = data.get("sub")
    role = data.get("role")

    if not isinstance(sub, str) or not sub:
        raise ValueError("Le payload JWT doit contenir 'sub' (str non vide).")
    if not isinstance(role, str) or not role:
        raise ValueError("Le payload JWT doit contenir 'role' (str non vide).")

    to_encode = data.copy()
    now = datetime.now(timezone.utc)

    if expires_delta is None:
        expires_delta = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    expire = now + expires_delta
    to_encode.update({"exp": expire, "iat": now})

    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt


def _decode_token(token: str) -> TokenData:
    """
    Décode le JWT et renvoie une instance de TokenData.
    Lève HTTPException si le token est invalide ou expiré.
    """
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        sub = payload.get("sub")
        role = payload.get("role")

        if not isinstance(sub, str) or not sub or not isinstance(role, str) or not role:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token invalide (champs manquants).",
            )

        # Vérification simple du rôle
        try:
            role_enum = RoleEnum(role)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token invalide (rôle inconnu).",
            )
        return TokenData(matricule=sub, role=role_enum)


    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide ou expiré.",
        )


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Récupère l'utilisateur courant à partir du JWT.
    Vérifie également que l'utilisateur existe encore en base.

    Invariants :
      - le matricule associé au token doit exister en base.
    """
    token_data = _decode_token(token)

    user = db.get(User, token_data.matricule)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur non trouvé.",
        )

    # Sanity checks (doit renvoyer 401, pas 500)
    if user.matricule != token_data.matricule or user.role != token_data.role:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide (incohérence utilisateur).",
        )


    return user


# =====================================================
# LOGIQUE SessionCode (nonce + signature HMAC)
# =====================================================

SESSION_CODE_SECRET = os.getenv("SESSION_CODE_SECRET", "CHANGE_ME_SESSION_SECRET")


def sign_session_code(nonce: str, session_id: str, ue_code: str) -> str:
    """
    Calcule une signature HMAC à partir de :
      - nonce
      - session_id
      - ue_code

    Cette signature est stockée dans SessionCode.signature
    pour empêcher la falsification côté client.
    """
    if not nonce or not session_id or not ue_code:
        raise HTTPException(status_code=400, detail="Paramètres SessionCode invalides.")
    message = f"{nonce}:{session_id}:{ue_code}".encode("utf-8")
    secret = SESSION_CODE_SECRET.encode("utf-8")
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def build_alphanumeric_code(nonce: str, signature: str) -> str:
    """
    Construit un code alphanumérique court à partir du nonce et
    des premiers caractères de la signature HMAC.

    Exemple: "nonce.signature_tronquee"
    Ce code pourra être encodé en QR côté front ou saisi manuellement.
    """
    if not nonce or not signature:
        raise HTTPException(status_code=400, detail="Code de session invalide.")
    short_sig = signature[:12]  # on tronque pour éviter un code trop long
    return f"{nonce}.{short_sig}"


def verify_alphanumeric_code(
    code: str,
    db: Session,
) -> SessionCode:
    """
    Vérifie qu'un code alphanumérique correspond à un SessionCode valide.

    Vérifications :
      - format nonce.signature_tronquée
      - SessionCode existant et non consommé
      - signature HMAC cohérente
      - non expiré

    Retourne l'objet SessionCode ou lève HTTPException.
    """
    if not isinstance(code, str) or not code:
        raise HTTPException(status_code=400, detail="Code de session invalide.")

    # 1. Découpage nonce / short_sig
    try:
        nonce, short_sig = code.split(".", 1)
    except ValueError:
        raise HTTPException(status_code=400, detail="Format de code de session invalide.")

    # 2. Recherche du SessionCode correspondant au nonce et non consommé
    session_code = (
        db.query(SessionCode)
        .filter(SessionCode.nonce == nonce, SessionCode.consumed.is_(False))
        .first()
    )
    if not session_code:
        raise HTTPException(status_code=404, detail="Code de session introuvable ou déjà utilisé.")

    # 3. Recalcul de la signature complète
    expected_sig = sign_session_code(session_code.nonce, session_code.session_id, session_code.ue_code)
    if not expected_sig.startswith(short_sig):
        raise HTTPException(status_code=400, detail="Code de session invalide (signature incorrecte).")

    # 4. Vérification expiration
    now = utcnow()
    if session_code.expires_at < now:
        raise HTTPException(status_code=400, detail="Code de session expiré.")

    return session_code
