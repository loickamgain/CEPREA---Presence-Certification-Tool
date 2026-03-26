# app/route/professor.py
"""
Routes liées au rôle PROFESSEUR dans CEPREA.

Fonctionnalités offertes au professeur :
  - Consulter son profil et son statut.
  - Mettre à jour certaines informations personnelles (nom, prénom, date de naissance).
  - Voir les UEs qu’il enseigne et s’y inscrire lui-même si besoin.
  - Voir les sessions qu’il dispense, avec filtres par période / UE.
  - Générer un SessionCode (QR + code alphanumérique) pour une session.
  - Voir la liste des étudiants présents / absents par session.
  - Marquer manuellement une présence.
  - Mettre à jour une présence (ex : ABSENCE_NON_JUSTIFIEE → ABSENCE_JUSTIFIEE).
  - Consulter les justificatifs déposés pour ses sessions.
  - Approuver / refuser un justificatif => mise à jour dans Presence.status.
  - Consulter des statistiques simples par UE (heures & présences).
"""

# ============================================================
# Standard library
# ============================================================
import hmac
import hashlib
import os
import secrets
from datetime import date, datetime, timedelta, time, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, update, func
from sqlalchemy.orm import Session

# ============================================================
# Application core
# ============================================================
from app.core.deps import require_professor
from app.core.auto_absences import auto_record_absences_for_session
from app.core.identity import (
    normalize_nom_for_db,
    normalize_prenom_for_db,
)

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Application models
# ============================================================
from app.schema.models import (
    JustificationDocument,
    Message,
    Presence,
    PresenceStatusEnum,
    RoleEnum,
    Session as SessionModel,
    SessionCode,
    StudentUE,
    TeacherUE,
    UE,
    User,
    utcnow,
)

# ============================================================
# Schemas (Pydantic)
# ============================================================
from app.schema.schema import (
    ProfessorJustificationOut,
    ManualPresenceCreate,
    PresenceOut,
    PresenceUpdate,
    ProfessorEnrollUERequest,
    ProfessorUeStats,
    ProfessorUePresenceSeries,
    ProfessorUePresencePoint,
    SessionCodeOut,
    SessionCodeWithDisplay,
    SessionOut,
    SessionPresenceStudent,
    UEOut,
    UserMini,
    UserOut,
    UserSelfUpdate,
)

router = APIRouter()


def _notify_secretariat_professor_ue_assign(
    db: Session,
    professor: User,
    ue_code: str,
    ue_nom: Optional[str],
    source: str,
) -> None:
    """
    Notifie le secrétariat lorsqu'un professeur s'associe à une UE.
    """
    assert isinstance(db, Session)
    assert isinstance(professor, User)
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"
    assert isinstance(source, str) and source.strip(), "source invalide"
    secretaires = db.query(User).filter(User.role == RoleEnum.SECRETARIAT).all()
    if not secretaires:
        return
    now_label = utcnow().date().isoformat()
    ue_label = f"{ue_code} — {ue_nom}" if ue_nom else ue_code
    for sec in secretaires:
        msg = Message(
            recipient_matricule=sec.matricule,
            sender_matricule=None,
            message_type="UE_PROF_ASSIGNMENT_NOTICE",
            title="Affectation d’un professeur à une UE",
            body=(
                "Expéditeur : Système CEPREA\n\n"
                "Un professeur a été affecté à une unité d’enseignement.\n\n"
                f"Professeur : {professor.prenom} {professor.nom}\n"
                f"Matricule : {professor.matricule}\n"
                f"UE : {ue_label}\n"
                f"Date d’affectation : {now_label}\n\n"
                "Merci d’enregistrer cette information pour le suivi administratif."
            ),
            metadata_={
                "prof_matricule": professor.matricule,
                "ue_code": ue_code,
                "ue_nom": ue_nom,
                "source": source,
                "date": now_label,
            },
            created_at=utcnow(),
        )
        db.add(msg)


def _notify_student_justification_approved(
    db: Session,
    student: User,
    professor: User,
    presence: Presence,
    session: SessionModel,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(professor, User)
    assert isinstance(presence, Presence)
    assert isinstance(session, SessionModel)
    ue_obj = session.ue or db.get(UE, session.ue_code)
    ue_label = _build_ue_label(session.ue_code, ue_obj.nom if ue_obj else None)
    date_label = session.jour.isoformat()
    start_label = _format_time(session.start_time)
    end_label = _format_time(session.end_time)

    heures = presence.heures_comptees
    heures_val = float(heures) if heures is not None else _session_duration_hours(session)
    heures_label = _format_hours(heures_val)

    body = (
        f"Expéditeur : {professor.prenom} {professor.nom}\n\n"
        f"Bonjour {student.prenom},\n\n"
        "Votre demande de justification d’absence pour la séance suivante :\n\n"
        f"{ue_label} — {date_label} — {start_label}–{end_label} ({heures_label} h)\n\n"
        "a été VALIDÉE.\n\n"
        "Statut de l’absence : Justifiée\n\n"
        "Vous pouvez consulter les détails dans votre espace personnel."
    )

    msg = Message(
        recipient_matricule=student.matricule,
        sender_matricule=professor.matricule,
        message_type="JUSTIFICATION_APPROVED",
        title=f"Justification validée — {ue_label} ({date_label})",
        body=body,
        metadata_={
            "student_matricule": student.matricule,
            "presence_id": presence.id,
            "session_id": session.id,
            "ue_code": session.ue_code,
            "ue_nom": ue_obj.nom if ue_obj else None,
            "date_seance": date_label,
            "heure_debut": start_label,
            "heure_fin": end_label,
            "nb_heures": heures_val,
        },
        created_at=utcnow(),
    )
    db.add(msg)


def _notify_student_justification_rejected(
    db: Session,
    student: User,
    professor: User,
    presence: Presence,
    session: SessionModel,
    commentaire_professeur: Optional[str],
) -> None:
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(professor, User)
    assert isinstance(presence, Presence)
    assert isinstance(session, SessionModel)
    ue_obj = session.ue or db.get(UE, session.ue_code)
    ue_label = _build_ue_label(session.ue_code, ue_obj.nom if ue_obj else None)
    date_label = session.jour.isoformat()
    start_label = _format_time(session.start_time)
    end_label = _format_time(session.end_time)

    heures = presence.heures_comptees
    heures_val = float(heures) if heures is not None else _session_duration_hours(session)
    heures_label = _format_hours(heures_val)

    comment = (commentaire_professeur or "").strip() or "Non renseigné"

    body = (
        f"Expéditeur : {professor.prenom} {professor.nom}\n\n"
        f"Bonjour {student.prenom},\n\n"
        "Votre demande de justification d’absence pour la séance suivante :\n\n"
        f"{ue_label} — {date_label} — {start_label}–{end_label} ({heures_label} h)\n\n"
        "a été REFUSÉE.\n\n"
        f"Motif du refus : {comment}\n\n"
        "Statut de l’absence : Non justifiée\n\n"
        "Si la période est encore ouverte, vous pouvez soumettre une nouvelle justification "
        "accompagnée de pièces justificatives."
    )

    msg = Message(
        recipient_matricule=student.matricule,
        sender_matricule=professor.matricule,
        message_type="JUSTIFICATION_REJECTED",
        title=f"Justification refusée — {ue_label} ({date_label})",
        body=body,
        metadata_={
            "student_matricule": student.matricule,
            "presence_id": presence.id,
            "session_id": session.id,
            "ue_code": session.ue_code,
            "ue_nom": ue_obj.nom if ue_obj else None,
            "date_seance": date_label,
            "heure_debut": start_label,
            "heure_fin": end_label,
            "nb_heures": heures_val,
            "commentaire_professeur": comment,
        },
        created_at=utcnow(),
    )
    db.add(msg)


def _notify_student_absence_recorded(
    db: Session,
    student: User,
    professor: User,
    presence: Presence,
    session: SessionModel,
) -> None:
    """
    Notifie l'étudiant lorsqu'une absence non justifiée est enregistrée/manuellement mise à jour.
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(professor, User)
    assert isinstance(presence, Presence)
    assert isinstance(session, SessionModel)

    ue_obj = session.ue or db.get(UE, session.ue_code)
    ue_label = _build_ue_label(session.ue_code, ue_obj.nom if ue_obj else None)
    date_label = session.jour.isoformat()
    start_label = _format_time(session.start_time)
    end_label = _format_time(session.end_time)
    heures_val = float(presence.heures_comptees) if presence.heures_comptees is not None else _session_duration_hours(session)
    heures_label = _format_hours(heures_val)

    body = (
        f"Expediteur : {professor.prenom} {professor.nom}\n\n"
        f"Bonjour {student.prenom},\n\n"
        "Une absence a ete enregistree pour la seance suivante :\n\n"
        f"UE : {ue_label}\n"
        f"Date : {date_label}\n"
        f"Horaire : {start_label}-{end_label}\n"
        f"Absence enregistree : {heures_label} h\n\n"
        "Vous pouvez soumettre une justification si le delai est encore ouvert."
    )

    msg = Message(
        recipient_matricule=student.matricule,
        sender_matricule=professor.matricule,
        message_type="ABSENCE_RECORDED",
        title="Absence enregistree - action possible",
        body=body,
        metadata_={
            "student_matricule": student.matricule,
            "presence_id": presence.id,
            "session_id": session.id,
            "ue_code": session.ue_code,
            "ue_nom": ue_obj.nom if ue_obj else None,
            "date_seance": date_label,
            "heure_debut": start_label,
            "heure_fin": end_label,
            "nb_heures": heures_val,
        },
        created_at=utcnow(),
    )
    db.add(msg)



# Clé secrète pour la signature des SessionCode (à définir dans l'env en prod)
SESSION_CODE_SECRET = os.getenv("SESSION_CODE_SECRET", "ceprea-session-code-dev-secret")


def to_utc(dt: datetime) -> datetime:
    """Retourne un datetime timezone-aware en UTC (même si dt est naive)."""
    assert isinstance(dt, datetime)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _session_duration_hours(session: SessionModel) -> float:
    """
    Retourne la durée d'une session en heures.
    - Utilise session.duree_heures si disponible.
    - Sinon, calcule via start_time/end_time.
    """
    assert isinstance(session, SessionModel)
    if session.duree_heures is not None:
        return float(session.duree_heures)

    start_dt = datetime.combine(session.jour, session.start_time)
    end_dt = datetime.combine(session.jour, session.end_time)
    if end_dt < start_dt:
        end_dt += timedelta(days=1)
    return max((end_dt - start_dt).total_seconds() / 3600, 0.0)


def _format_time(t: time) -> str:
    assert t is None or isinstance(t, time)
    return t.strftime("%H:%M") if t else "-"


def _format_hours(value: Optional[float]) -> str:
    assert value is None or isinstance(value, (int, float))
    if value is None:
        return "-"
    text = f"{value:.2f}"
    return text.rstrip("0").rstrip(".")


def _build_ue_label(ue_code: str, ue_nom: Optional[str]) -> str:
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"
    return f"{ue_code} — {ue_nom}" if ue_nom else ue_code


def _academic_year_start(now: datetime) -> datetime:
    """
    Retourne le 1er septembre de l'année académique en cours.
    Exemple: si on est en février 2026 -> 2025-09-01.
    """
    assert isinstance(now, datetime)
    start_year = now.year if now.month >= 9 else now.year - 1
    return datetime(start_year, 9, 1, tzinfo=now.tzinfo)



# ============================================================
# Fonctions utilitaires de normalisation (cohérentes avec auth/student)
# ============================================================

def _sign_session_code(session_id: str, nonce: str) -> str:
    """
    Crée une signature HMAC pour un SessionCode.

    Même si pour l’instant le check-in étudiant ne vérifie que l'id du code,
    la signature est prête pour une validation cryptographique ultérieure.
    """
    msg = f"{session_id}:{nonce}".encode("utf-8")
    key = SESSION_CODE_SECRET.encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()

# helper
def _ensure_prof_can_access_ue(*, db: Session, prof_matricule: str, ue_code: str) -> None:
    link = db.get(TeacherUE, (prof_matricule, ue_code))
    if not link:
        raise HTTPException(status_code=403, detail="Accès interdit : vous n'enseignez pas cette UE.")


# ============================================================
# 1. Profil professeur
# ============================================================

@router.get("/me", response_model=UserOut, tags=["professor"])
async def get_profile(
    current_prof: User = Depends(require_professor),
):
    """
    Retourne le profil complet du professeur courant.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR
    return current_prof


@router.patch("/me", response_model=UserOut, tags=["professor"])
async def update_profile(
    payload: UserSelfUpdate,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Permet au professeur de mettre à jour certaines informations personnelles :
      - nom
      - prénom

    Les contraintes de formatage (nom en MAJ, prénom capitalisé) sont respectées.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    updated = False

    if payload.nom is not None:
        current_prof.nom = normalize_nom_for_db(payload.nom)
        updated = True

    if payload.prenom is not None:
        current_prof.prenom = normalize_prenom_for_db(payload.prenom)
        updated = True

    payload_date_naissance = getattr(payload, "date_naissance", None)
    if payload_date_naissance is not None and payload_date_naissance != current_prof.date_naissance:
        raise HTTPException(
            status_code=400,
            detail="La date de naissance est immuable (cohérence avec le matricule).",
        )


    if not updated:
        return current_prof

    db.add(current_prof)
    db.commit()
    db.refresh(current_prof)
    return current_prof


# ============================================================
# 2. UEs enseignées par le professeur
# ============================================================

@router.get("/ues", response_model=List[UEOut], tags=["professor"])
async def list_my_ues(
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Liste des UEs enseignées par le professeur (via TeacherUE).
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    links = (
        db.query(TeacherUE)
        .filter(TeacherUE.user_matricule == current_prof.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in links]

    if not ue_codes:
        return []

    ues = db.query(UE).filter(UE.code.in_(ue_codes)).all()
    return ues


@router.get("/ues/all", response_model=List[UEOut], tags=["professor"])
async def list_all_ues(
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Liste toutes les UEs pour que le professeur puisse s'y associer.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    ues = db.query(UE).order_by(UE.code.asc()).all()
    return ues


@router.post("/ues/enroll", tags=["professor"])
async def enroll_in_ue_as_professor(
    payload: ProfessorEnrollUERequest,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Permet au professeur de s’associer lui-même à une UE qu’il dispense.

    Invariants :
      - l'UE doit exister
      - le lien (TeacherUE) ne doit pas déjà exister (sinon on ne fait rien)
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    link = db.get(TeacherUE, (current_prof.matricule, payload.ue_code))
    if link:
        return {"detail": "Vous êtes déjà associé à cette UE."}

    link = TeacherUE(
        user_matricule=current_prof.matricule,
        ue_code=payload.ue_code,
    )

    db.add(link)
    _notify_secretariat_professor_ue_assign(
        db=db,
        professor=current_prof,
        ue_code=payload.ue_code,
        ue_nom=ue.nom,
        source="professor_self",
    )
    db.commit()
    db.refresh(link)
    return {"detail": "Association à l’UE enregistrée."}


@router.delete("/ues/{ue_code}", status_code=status.HTTP_204_NO_CONTENT, tags=["professor"])
async def unenroll_from_ue_as_professor(
    ue_code: str,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Désassociation du professeur courant d'une UE.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"

    link = db.get(TeacherUE, (current_prof.matricule, ue_code))
    if not link:
        raise HTTPException(status_code=404, detail="Association introuvable.")

    db.delete(link)
    db.commit()
    return None


# ============================================================
# 3. Sessions du professeur
# ============================================================
@router.get("/sessions", response_model=List[SessionOut], tags=["professor"])
async def list_my_sessions(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    ue_code: Optional[str] = None,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    assert current_prof.role == RoleEnum.PROFESSEUR

    now = utcnow()
    if start is None:
        start = now
    if end is None:
        end = now + timedelta(days=7)
    if start >= end:
        raise HTTPException(status_code=400, detail="Période invalide : start doit être strictement < end.")
    
    # Validation fenêtre horaire
    if heure_min is not None and heure_max is not None and heure_min >= heure_max:
        raise HTTPException(
            status_code=400,
            detail="Fenêtre horaire invalide : heure_min doit être strictement < heure_max.",
        )

    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    # 1) UEs du prof via table d'association
    my_links = (
        db.query(TeacherUE.ue_code)
        .filter(TeacherUE.user_matricule == current_prof.matricule)
        .all()
    )
    my_ue_codes = [row[0] for row in my_links]

    if not my_ue_codes:
        return []

    if ue_code:
        if ue_code not in my_ue_codes:
            raise HTTPException(status_code=403, detail="Accès interdit : vous n'enseignez pas cette UE.")
        allowed_ue_codes = [ue_code]
    else:
        allowed_ue_codes = my_ue_codes

    # 2) Base query (UEs autorisées)
    q = db.query(SessionModel).filter(SessionModel.ue_code.in_(allowed_ue_codes))

    # 2.a) Filtre période exact (datetime) sur (jour + start_time)
    # Inclus si:
    #  - jour > start_date
    #  - OU jour == start_date ET start_time >= start_t
    q = q.filter(
        or_(
            SessionModel.jour > start_date,
            and_(SessionModel.jour == start_date, SessionModel.start_time >= start_t),
        )
    )

    # Exclure si:
    #  - jour > end_date
    #  - OU jour == end_date ET start_time >= end_t
    # (on garde donc < end)
    q = q.filter(
        or_(
            SessionModel.jour < end_date,
            and_(SessionModel.jour == end_date, SessionModel.start_time < end_t),
        )
    )

    # 2.b) Fenêtre horaire (overlap)
    if heure_min is not None and heure_max is not None:
        q = q.filter(SessionModel.end_time > heure_min, SessionModel.start_time < heure_max)
    elif heure_min is not None:
        q = q.filter(SessionModel.end_time > heure_min)
    elif heure_max is not None:
        q = q.filter(SessionModel.start_time < heure_max)

    sessions = q.order_by(SessionModel.jour.asc(), SessionModel.start_time.asc()).all()
    if not sessions:
        return []

    # 3) Enrichissement profs par UE
    ue_codes_in_sessions = sorted({s.ue_code for s in sessions})

    rows = (
        db.query(TeacherUE.ue_code, User)
        .join(User, User.matricule == TeacherUE.user_matricule)
        .filter(TeacherUE.ue_code.in_(ue_codes_in_sessions))
        .all()
    )

    profs_by_ue: Dict[str, List[UserMini]] = {}
    for ue_c, prof_user in rows:
        profs_by_ue.setdefault(ue_c, []).append(
            UserMini(
                matricule=prof_user.matricule,
                nom=prof_user.nom,
                prenom=prof_user.prenom,
                email=prof_user.email,
                role=prof_user.role,
            )
        )

    # 4) ORM -> Pydantic + injecter profs
    result: List[SessionOut] = []
    for s in sessions:
        out = SessionOut.model_validate(s, from_attributes=True)
        out = out.model_copy(update={"profs": profs_by_ue.get(s.ue_code, [])})
        result.append(out)

    return result


# ============================================================
# 4. Génération de SessionCode pour une session
# ============================================================

@router.post(
    "/sessions/{session_id}/session-code",
    response_model=SessionCodeWithDisplay,
    tags=["professor"],
)
async def generate_session_code(
    session_id: str,
    validity_minutes: int = 15,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Génère un SessionCode pour la session spécifiée.

    Le SessionCode contient :
      - session_id
      - ue_code
      - nonce : chaîne alphanumérique unique (sert aussi de "code à écrire au tableau")
      - signature : HMAC(session_id, nonce, SECRET)
      - expires_at : maintenant + validity_minutes
      - consumed = False

    On renvoie :
      - l'objet SessionCode (ORM -> Pydantic)
      - code_alphanum = nonce
      - qr_payload = id du SessionCode (à encoder en QR dans le front)
    """
    assert current_prof.role == RoleEnum.PROFESSEUR
    if validity_minutes <= 0:
        raise HTTPException(
            status_code=400,
            detail="validity_minutes doit être strictement positif.",
        )

    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")

    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    now = datetime.now(timezone.utc)

    active_sc = (
        db.query(SessionCode)
        .filter(
            SessionCode.session_id == session.id,
            SessionCode.consumed.is_(False),
            SessionCode.expires_at > now,
        )
        .order_by(SessionCode.expires_at.desc())
        .first()
    )
    if active_sc:
        active_expires_at = to_utc(active_sc.expires_at)
        if active_expires_at > now:
            return SessionCodeWithDisplay(
                session_code=active_sc,
                code_alphanum=active_sc.nonce,
                qr_payload=str(active_sc.id),
            )

    expires_at = now + timedelta(minutes=validity_minutes)

    nonce = secrets.token_urlsafe(12)  # code alphanum unique
    signature = _sign_session_code(session_id=session.id, nonce=nonce)

    sc = SessionCode(
        session_id=session.id,
        nonce=nonce,
        signature=signature,
        expires_at=expires_at,
        consumed=False,
        consumed_at=None,
    )

    db.add(sc)
    db.commit()
    db.refresh(sc)

    # Invariant : le SessionCode n’est pas consommé et n’est pas expiré
    assert sc.consumed is False
    expires_at = to_utc(sc.expires_at)
    if expires_at <= now:
        raise HTTPException(
            status_code=400,
            detail="Session code expiré."
    )

    # qr_payload : ici on encode simplement l'id du SessionCode

    return SessionCodeWithDisplay(
        session_code=sc,
        code_alphanum=sc.nonce,
        qr_payload=str(sc.id),
    )

@router.post(
    "/session-codes/{session_code_id}/revoke",
    response_model=SessionCodeOut,
    tags=["professor"],
)
async def revoke_session_code(
    session_code_id: str,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Révoque manuellement un SessionCode (consumed=True).
    Utilisé pour invalider un QR avant expiration.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    sc = db.get(SessionCode, session_code_id)
    if not sc:
        raise HTTPException(status_code=404, detail="SessionCode introuvable.")

    session = sc.session or db.get(SessionModel, sc.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session associée introuvable.")

    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    sc.consumed = True
    sc.consumed_at = utcnow()
    db.commit()
    db.refresh(sc)

    return sc


# ============================================================
# 5. Liste des étudiants présents / absents sur une session
# ============================================================

@router.get(
    "/sessions/{session_id}/presences",
    response_model=List[SessionPresenceStudent],
    tags=["professor"],
)
async def list_session_presences(
    session_id: str,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Retourne, pour une session :
      - tous les étudiants inscrits à l’UE de la session,
      - avec leur statut de présence :
          * PRESENT
          * EXCUSE_PARALLELE
          * ABSENCE_JUSTIFIEE
          * ABSENCE_NON_JUSTIFIEE
          * None si aucune Presence n’existe encore (considéré comme absent brut).

    Permet au professeur de voir d’un coup qui est présent ou non.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")

    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    # Étudiants inscrits à l’UE
    enrollments = (
        db.query(StudentUE)
        .filter(StudentUE.ue_code == session.ue_code)
        .all()
    )
    student_mats = [e.user_matricule for e in enrollments]

    if not student_mats:
        return []

    # Étudiants (users)
    students = (
        db.query(User)
        .filter(User.matricule.in_(student_mats))
        .all()
    )
    student_by_mat = {s.matricule: s for s in students}

    # Présences existantes pour cette session
    presences = (
        db.query(Presence)
        .filter(Presence.session_id == session.id)
        .all()
    )
    presence_by_student = {p.student_matricule: p for p in presences}

    results: List[SessionPresenceStudent] = []

    for mat in student_mats:
        user = student_by_mat.get(mat)
        if not user:
            # inscription incohérente => on ignore
            continue

        p = presence_by_student.get(mat)

        results.append(
            SessionPresenceStudent(
                student_matricule=mat,
                student_nom=user.nom,
                student_prenom=user.prenom,
                presence_id=p.id if p else None,
                status=p.status if p else None,
                heures_comptees=p.heures_comptees if p else None,
            )
        )

    return results


# ============================================================
# 5bis. Enregistrement automatique des absences
# ============================================================
@router.post(
    "/sessions/{session_id}/auto-absences",
    response_model=List[PresenceOut],
    tags=["professor"],
)
async def auto_record_absences(
    session_id: str,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Enregistre automatiquement les absences pour les étudiants
    inscrits à l'UE de la session qui n'ont pas de présence.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")

    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    created = auto_record_absences_for_session(db=db, session=session, notify=True)
    if created:
        db.commit()
        for presence in created:
            db.refresh(presence)
    else:
        db.rollback()
    return created


# ============================================================
# 6. Marquage manuel de présence & mise à jour de présence
# ============================================================
@router.post(
    "/sessions/{session_id}/presences/manual",
    response_model=PresenceOut,
    tags=["professor"],
)
async def mark_manual_presence(
    session_id: str,
    payload: ManualPresenceCreate,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Marque manuellement une présence pour un étudiant sur une session.

    Utilisation typique :
      - étudiant sans smartphone,
      - problème technique avec le QR-code.


    Invariants :
      - la session doit être dans une UE que le prof enseigne (TeacherUE)
      - l’étudiant doit exister et être ETUDIANT
      - l’étudiant doit être inscrit à l’UE de la session
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")

    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    student = db.get(User, payload.student_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    enrollment = db.get(StudentUE, (payload.student_matricule, session.ue_code))
    if not enrollment:
        raise HTTPException(status_code=403, detail="Cet étudiant n’est pas inscrit à cette UE.")

    presence = (
        db.query(Presence)
        .filter(
            Presence.student_matricule == payload.student_matricule,
            Presence.session_id == session.id,
        )
        .first()
    )

    heures_in = payload.heures_comptees
    if heures_in is None:
        heures_dec = Decimal(str(_session_duration_hours(session))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    else:
        heures_dec = Decimal(str(heures_in)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    now = utcnow()

    if presence:
        presence.status = payload.status
        presence.heures_comptees = heures_dec
        presence.horodatage = now
    else:
        presence = Presence(
            student_matricule=payload.student_matricule,
            session_id=session.id,
            status=payload.status,
            heures_comptees=heures_dec,
            horodatage=now,
        )
        db.add(presence)

    if payload.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
        db.flush()
        _notify_student_absence_recorded(
            db=db,
            student=student,
            professor=current_prof,
            presence=presence,
            session=session,
        )

    db.commit()
    db.refresh(presence)

    # Sanity checks post-commit
    assert presence.session_id == session.id
    assert presence.student_matricule == payload.student_matricule
    assert presence.session.ue_code == session.ue_code  # optionnel mais utile
    assert presence.status == payload.status            # optionnel

    return presence

@router.patch(
    "/presences/{presence_id}",
    response_model=PresenceOut,
    tags=["professor"],
)
async def update_presence(
    presence_id: str,
    payload: PresenceUpdate,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Met à jour une présence existante (ex : après réception d’un justificatif).

    Exemple :
      - ABSENCE_NON_JUSTIFIEE -> ABSENCE_JUSTIFIEE
      - ajuster heures_comptees si besoin.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    presence = db.get(Presence, presence_id)
    if not presence:
        raise HTTPException(status_code=404, detail="Présence introuvable.")

    session = presence.session
    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)
    previous_status = presence.status

    if payload.status is not None:
        presence.status = payload.status
    if payload.heures_comptees is not None:
        presence.heures_comptees = Decimal(str(payload.heures_comptees)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    if (
        presence.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE
        and previous_status != PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE
    ):
        student = db.get(User, presence.student_matricule)
        if student:
            _notify_student_absence_recorded(
                db=db,
                student=student,
                professor=current_prof,
                presence=presence,
                session=session,
            )

    db.commit()
    db.refresh(presence)
    return presence


# ============================================================
# 7. Justificatifs d’absence (vue professeur)
# ============================================================

@router.get(
    "/justifications",
    response_model=List[ProfessorJustificationOut],
    tags=["professor"],
)
async def list_justifications_for_professor(
    session_id: Optional[str] = None,
    ue_code: Optional[str] = None,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Liste les justificatifs déposés pour les présences des sessions
    enseignées par le professeur.

    Filtres optionnels :
      - session_id
      - ue_code
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    my_ue_codes = [
        row[0]
        for row in db.query(TeacherUE.ue_code)
        .filter(TeacherUE.user_matricule == current_prof.matricule)
        .all()
    ]
    if not my_ue_codes:
        return []

    q = (
        db.query(JustificationDocument, Presence, SessionModel)
        .join(Presence, JustificationDocument.presence_id == Presence.id)
        .join(SessionModel, Presence.session_id == SessionModel.id)
        .filter(SessionModel.ue_code.in_(my_ue_codes))
    )

    if session_id:
        q = q.filter(SessionModel.id == session_id)
    if ue_code:
        # sécurité: l'UE demandée doit être dans celles du prof
        if ue_code not in my_ue_codes:
            raise HTTPException(status_code=403, detail="Accès interdit : vous n'enseignez pas cette UE.")
        q = q.filter(SessionModel.ue_code == ue_code)

    rows = (
        q.order_by(SessionModel.jour.asc(), SessionModel.start_time.asc(), JustificationDocument.date_depot.asc())
        .all()
    )

    return [
        ProfessorJustificationOut(
            id=justif.id,
            presence_id=justif.presence_id,
            justif_type=justif.justif_type,
            fichier_ref=justif.fichier_ref,
            intitule=justif.intitule,
            date_depot=justif.date_depot,
            presence_status=presence.status,
            student_matricule=presence.student_matricule,
            session_id=presence.session_id,
            ue_code=session.ue_code,
            session_jour=session.jour,
            session_start_time=session.start_time,
            session_end_time=session.end_time,
        )
        for justif, presence, session in rows
    ]


@router.post(
    "/justifications/{justif_id}/approve",
    response_model=PresenceOut,
    tags=["professor"],
)
async def approve_justification(
    justif_id: str,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Approuve un justificatif.

    Effet de bord :
      - met à jour Presence.status = ABSENCE_JUSTIFIEE
        (ou EXCUSE_PARALLELE si tu ajoutes plus tard une logique spécifique).
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    justif = db.get(JustificationDocument, justif_id)
    if not justif:
        raise HTTPException(status_code=404, detail="Justificatif introuvable.")

    presence = justif.presence
    session = presence.session
    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)


    # Règle métier simple : toute absence avec justificatif approuvé passe en ABSENCE_JUSTIFIEE
    presence.status = PresenceStatusEnum.ABSENCE_JUSTIFIEE

    student = db.get(User, presence.student_matricule)
    if student:
        _notify_student_justification_approved(
            db=db,
            student=student,
            professor=current_prof,
            presence=presence,
            session=session,
        )

    db.commit()
    db.refresh(presence)

    return presence


@router.post(
    "/justifications/{justif_id}/reject",
    response_model=PresenceOut,
    tags=["professor"],
)
async def reject_justification(
    justif_id: str,
    commentaire_professeur: Optional[str] = None,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Refuse un justificatif.

    Effet de bord :
      - met / laisse Presence.status = ABSENCE_NON_JUSTIFIEE.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    justif = db.get(JustificationDocument, justif_id)
    if not justif:
        raise HTTPException(status_code=404, detail="Justificatif introuvable.")

    presence = justif.presence
    session = presence.session
    _ensure_prof_can_access_ue(db=db, prof_matricule=current_prof.matricule, ue_code=session.ue_code)

    comment_clean = (commentaire_professeur or "").strip() or None
    if comment_clean and len(comment_clean) > 1200:
        raise HTTPException(
            status_code=400,
            detail="Le motif de refus est trop long (max 1200 caractères).",
        )

    presence.status = PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE

    student = db.get(User, presence.student_matricule)
    if student:
        _notify_student_justification_rejected(
            db=db,
            student=student,
            professor=current_prof,
            presence=presence,
            session=session,
            commentaire_professeur=comment_clean,
        )

    db.commit()
    db.refresh(presence)

    return presence


# ============================================================
# 8. Statistiques simples par UE pour le professeur
# ============================================================
@router.get(
    "/stats/by-ue",
    response_model=List[ProfessorUeStats],
    tags=["professor"],
)
async def get_professor_stats_by_ue(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Statistiques simples par UE pour le professeur sur une période :
      - heures_inscrites : somme des durées des sessions des UEs qu'il enseigne
      - heures_suivies   : somme des heures_comptees des présences PRESENT
        sur ces sessions.
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    now = utcnow()
    if start is None:
        start = _academic_year_start(now)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    # 1) UEs du prof via table d'association
    my_links = (
        db.query(TeacherUE.ue_code)
        .filter(TeacherUE.user_matricule == current_prof.matricule)
        .all()
    )
    my_ue_codes = [row[0] for row in my_links]

    if not my_ue_codes:
        return []

    # 2) Sessions des UEs autorisées + filtres période
    sessions = (
        db.query(SessionModel)
        .filter(SessionModel.ue_code.in_(my_ue_codes))
        .filter(
            or_(
                SessionModel.jour > start_date,
                and_(SessionModel.jour == start_date, SessionModel.start_time >= start_t),
            )
        )
        .filter(
            or_(
                SessionModel.jour < end_date,
                and_(SessionModel.jour == end_date, SessionModel.start_time < end_t),
            )
        )
        .all()
    )

    if not sessions:
        return []

    # 3) Grouper sessions par UE
    ue_sessions_map = {}
    for s in sessions:
        ue_sessions_map.setdefault(s.ue_code, []).append(s)

    results: List[ProfessorUeStats] = []

    for ue_code, ue_sessions in ue_sessions_map.items():
        # heures inscrites = somme duree sessions (Decimal/Numeric)
        heures_inscrites_dec = Decimal(str(sum(_session_duration_hours(s) for s in ue_sessions))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        session_ids = [s.id for s in ue_sessions]
        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(
                    Presence.session_id.in_(session_ids),
                    Presence.status == PresenceStatusEnum.PRESENT,
                )
                .all()
            )

        heures_suivies_dec = sum(
            ((p.heures_comptees or Decimal("0.00")) for p in presences),
            Decimal("0.00"),
        )

        ue_obj = db.get(UE, ue_code)
        ue_nom = getattr(ue_obj, "nom", None) if ue_obj else None

        results.append(
            ProfessorUeStats(
                ue_code=ue_code,
                ue_nom=ue_nom,
                heures_inscrites=heures_inscrites_dec,
                heures_suivies=heures_suivies_dec,
            )
        )

    return results


@router.get(
    "/stats/by-ue/series",
    response_model=List[ProfessorUePresenceSeries],
    tags=["professor"],
)
async def get_professor_stats_by_ue_series(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    granularity: str = "day",
    current_prof: User = Depends(require_professor),
    db: Session = Depends(get_db),
):
    """
    Séries temporelles par UE (présences/absences par statut).

    - granularity: "day" (default) ou "week"
    - absences non justifiées incluent les étudiants sans présence enregistrée
    """
    assert current_prof.role == RoleEnum.PROFESSEUR

    if granularity not in ("day", "week", "month", "academic_year"):
        raise HTTPException(status_code=400, detail="granularity invalide (day|week|month|academic_year)")

    now = utcnow()
    if start is None:
        start = _academic_year_start(now)
    if end is None:
        end = now

    if start >= end:
        raise HTTPException(status_code=400, detail="Période invalide : start doit être < end.")

    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    # 1) UEs du prof via table d'association
    my_links = (
        db.query(TeacherUE.ue_code)
        .filter(TeacherUE.user_matricule == current_prof.matricule)
        .all()
    )
    my_ue_codes = [row[0] for row in my_links]

    if not my_ue_codes:
        return []

    # 2) Nom des UEs (pour affichage)
    ue_rows = db.query(UE.code, UE.nom).filter(UE.code.in_(my_ue_codes)).all()
    ue_name_by_code = {code: nom for code, nom in ue_rows}

    # 3) Sessions des UEs autorisées + filtres période
    sessions = (
        db.query(SessionModel)
        .filter(SessionModel.ue_code.in_(my_ue_codes))
        .filter(
            or_(
                SessionModel.jour > start_date,
                and_(SessionModel.jour == start_date, SessionModel.start_time >= start_t),
            )
        )
        .filter(
            or_(
                SessionModel.jour < end_date,
                and_(SessionModel.jour == end_date, SessionModel.start_time < end_t),
            )
        )
        .all()
    )

    # Compter les étudiants inscrits par UE
    enroll_rows = (
        db.query(StudentUE.ue_code, func.count(StudentUE.user_matricule))
        .filter(StudentUE.ue_code.in_(my_ue_codes))
        .group_by(StudentUE.ue_code)
        .all()
    )
    enrolled_by_ue = {code: int(count) for code, count in enroll_rows}

    # Préparer structure (même si pas de sessions)
    series_by_ue: Dict[str, Dict[date, Dict[str, int]]] = {code: {} for code in my_ue_codes}

    if sessions:
        session_ids = [s.id for s in sessions]

        status_rows = (
            db.query(Presence.session_id, Presence.status, func.count(Presence.id))
            .filter(Presence.session_id.in_(session_ids))
            .group_by(Presence.session_id, Presence.status)
            .all()
        )
        counts_by_session: Dict[str, Dict[PresenceStatusEnum, int]] = {}
        for sid, status, count in status_rows:
            counts_by_session.setdefault(sid, {})[status] = int(count)

        for s in sessions:
            total = enrolled_by_ue.get(s.ue_code, 0)
            counts = counts_by_session.get(s.id, {})
            present = counts.get(PresenceStatusEnum.PRESENT, 0)
            excuse = counts.get(PresenceStatusEnum.EXCUSE_PARALLELE, 0)
            abs_just = counts.get(PresenceStatusEnum.ABSENCE_JUSTIFIEE, 0)
            abs_non = counts.get(PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE, 0)
            recorded = present + excuse + abs_just + abs_non
            missing = max(total - recorded, 0)
            abs_non += missing

            bucket_date = s.jour
            if granularity == "week":
                bucket_date = s.jour - timedelta(days=s.jour.weekday())
            elif granularity == "month":
                bucket_date = date(s.jour.year, s.jour.month, 1)
            elif granularity == "academic_year":
                start_year = s.jour.year if s.jour.month >= 9 else s.jour.year - 1
                bucket_date = date(start_year, 9, 1)

            by_date = series_by_ue.setdefault(s.ue_code, {})
            entry = by_date.get(bucket_date)
            if entry is None:
                by_date[bucket_date] = {
                    "present": present,
                    "excuse_parallele": excuse,
                    "absence_justifiee": abs_just,
                    "absence_non_justifiee": abs_non,
                }
            else:
                entry["present"] += present
                entry["excuse_parallele"] += excuse
                entry["absence_justifiee"] += abs_just
                entry["absence_non_justifiee"] += abs_non

    results: List[ProfessorUePresenceSeries] = []
    for ue_code in sorted(series_by_ue.keys()):
        points_map = series_by_ue.get(ue_code, {})
        points = [
            ProfessorUePresencePoint(
                date=point_date,
                present=vals["present"],
                excuse_parallele=vals["excuse_parallele"],
                absence_justifiee=vals["absence_justifiee"],
                absence_non_justifiee=vals["absence_non_justifiee"],
            )
            for point_date, vals in sorted(points_map.items(), key=lambda item: item[0])
        ]

        results.append(
            ProfessorUePresenceSeries(
                ue_code=ue_code,
                ue_nom=ue_name_by_code.get(ue_code),
                points=points,
            )
        )

    return results
