# app/route/messages.py
"""
Boîte de réception (messages/notifications) pour tous les utilisateurs.
"""

# ============================================================
# Standard library
# ============================================================
from typing import List

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

# ============================================================
# Application core
# ============================================================
from app.core.deps import get_current_active_user

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Models
# ============================================================
from app.schema.models import Message, User, utcnow

# ============================================================
# Schemas (Pydantic)
# ============================================================
from app.schema.schema import MessageOut


router = APIRouter()


@router.get("", response_model=List[MessageOut], tags=["messages"])
async def list_messages(
    limit: int = 50,
    offset: int = 0,
    unread_only: bool = False,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Liste des messages de l'utilisateur courant.
    """
    safe_limit = max(1, min(limit, 100))
    safe_offset = max(offset, 0)

    q = db.query(Message).filter(Message.recipient_matricule == current_user.matricule)
    if unread_only:
        q = q.filter(Message.read_at.is_(None))

    return (
        q.order_by(Message.created_at.desc())
        .offset(safe_offset)
        .limit(safe_limit)
        .all()
    )


@router.get("/unread-count", tags=["messages"])
async def get_unread_count(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Nombre de messages non lus.
    """
    count = (
        db.query(Message)
        .filter(
            Message.recipient_matricule == current_user.matricule,
            Message.read_at.is_(None),
        )
        .count()
    )
    return {"count": count}


@router.post("/{message_id}/read", response_model=MessageOut, tags=["messages"])
async def mark_message_read(
    message_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Marque un message comme lu.
    """
    msg = db.get(Message, message_id)
    if not msg or msg.recipient_matricule != current_user.matricule:
        raise HTTPException(status_code=404, detail="Message introuvable.")

    if msg.read_at is None:
        msg.read_at = utcnow()
        db.commit()
        db.refresh(msg)

    return msg
