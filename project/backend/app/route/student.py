# app/route/student.py
"""
Routes liées au rôle ETUDIANT dans CEPREA.
"""

# ============================================================
# Standard library
# ============================================================
from datetime import datetime, date, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import uuid
from typing import Dict, List, Optional

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload

# ============================================================
# Application core
# ============================================================
from app.core.deps import require_student
from app.core.identity import (
    normalize_nom_for_db,
    normalize_prenom_for_db,
)

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Models
# ============================================================
from app.schema.models import (
    Message,
    Presence,
    PresenceStatusEnum,
    Report,
    RoleEnum,
    Session as SessionModel,
    SessionCode,
    StudentUE,
    TeacherUE,
    UE,
    User,
    JustificationDocument,
    utcnow,
)

# ============================================================
# Schemas (Pydantic)
# ============================================================
from app.schema.schema import (
    JustificationDocumentCreate,
    JustificationDocumentOut,
    PresenceOut,
    PresenceWithSession,
    ReportOut,
    SessionCheckinRequest,
    SessionOut,
    StudentEnrollUERequest,
    StudentUEOut,
    StudentUeStats,
    StudentUePresenceSeries,
    StudentUePresencePoint,
    UEOut,
    UserOut,
    UserSelfUpdate,
)


router = APIRouter()
JUSTIFICATION_DELAY_DAYS = 7
ABSENCE_NOTIFICATION_TYPES = ("ABSENCE_AUTO_RECORDED", "ABSENCE_RECORDED")
ZERO_HOURS = Decimal("0.00")

# ============================================================
# Fonctions utilitaires de normalisation (cohérentes avec auth.py)
# ============================================================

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


def _to_decimal_hours(value: Decimal | float | int) -> Decimal:
    assert isinstance(value, (Decimal, float, int))
    dec_value = value if isinstance(value, Decimal) else Decimal(str(value))
    return dec_value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _sum_session_hours(sessions: List[SessionModel]) -> Decimal:
    return sum(
        (_to_decimal_hours(_session_duration_hours(session)) for session in sessions),
        ZERO_HOURS,
    )


def _to_utc(dt: datetime) -> datetime:
    """Retourne un datetime timezone-aware en UTC (même si dt est naive)."""
    assert isinstance(dt, datetime)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)

def _get_overlapping_sessions_for_student(
    db: Session,
    student_matricule: str,
    base_session: SessionModel,
) -> List[SessionModel]:
    """
    Récupère les sessions qui chevauchent la session de référence,
    pour lesquelles l'étudiant est inscrit (StudentUE).
    """
    assert isinstance(db, Session)
    assert isinstance(student_matricule, str) and student_matricule.strip()
    assert isinstance(base_session, SessionModel)
    return (
        db.query(SessionModel)
        .join(StudentUE, StudentUE.ue_code == SessionModel.ue_code)
        .filter(
            StudentUE.user_matricule == student_matricule,
            SessionModel.jour == base_session.jour,
            SessionModel.id != base_session.id,
            SessionModel.start_time < base_session.end_time,
            SessionModel.end_time > base_session.start_time,
        )
        .all()
    )


def _apply_parallel_excuse_to_overlaps(
    db: Session,
    student: User,
    base_session: SessionModel,
    now: datetime,
) -> List[SessionModel]:
    """
    Marque EXCUSE_PARALLELE sur les sessions en conflit d'horaire.
    Ne remplace pas un statut PRESENT ou ABSENCE_JUSTIFIEE.
    Retourne la liste des sessions effectivement impactées.
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(base_session, SessionModel)
    assert isinstance(now, datetime)
    overlaps = _get_overlapping_sessions_for_student(db, student.matricule, base_session)
    impacted_sessions: List[SessionModel] = []

    for s in overlaps:
        presence = (
            db.query(Presence)
            .filter(
                Presence.student_matricule == student.matricule,
                Presence.session_id == s.id,
            )
            .first()
        )

        heures_comptees = _to_decimal_hours(_session_duration_hours(s))
        assert heures_comptees >= Decimal("0.00")

        if presence:
            if presence.status in {PresenceStatusEnum.PRESENT, PresenceStatusEnum.ABSENCE_JUSTIFIEE}:
                continue

            presence.status = PresenceStatusEnum.EXCUSE_PARALLELE
            presence.heures_comptees = heures_comptees
            presence.horodatage = now
        else:
            presence = Presence(
                student_matricule=student.matricule,
                session_id=s.id,
                status=PresenceStatusEnum.EXCUSE_PARALLELE,
                heures_comptees=heures_comptees,
                horodatage=now,
            )
            db.add(presence)

        impacted_sessions.append(s)

    return impacted_sessions


def _notify_professors_parallel_excuse(
    db: Session,
    student: User,
    sessions: List[SessionModel],
) -> None:
    """
    Notifie les professeurs des UEs concernées par une présence excusée parallèle.
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(sessions, list)
    if not sessions:
        return

    ue_codes = {s.ue_code for s in sessions}
    if not ue_codes:
        return

    teacher_rows = (
        db.query(TeacherUE)
        .filter(TeacherUE.ue_code.in_(ue_codes))
        .all()
    )
    profs_by_ue: Dict[str, List[str]] = {}
    for row in teacher_rows:
        profs_by_ue.setdefault(row.ue_code, []).append(row.user_matricule)

    for s in sessions:
        for prof_matricule in profs_by_ue.get(s.ue_code, []):
            msg = Message(
                recipient_matricule=prof_matricule,
                sender_matricule=student.matricule,
                message_type="AUTO_EXCUSE_PARALLELE",
                title="Présence excusée automatiquement (conflit d'horaire)",
                body=(
                    f"L'étudiant {student.matricule} ({student.prenom} {student.nom}) "
                    f"a marqué sa présence sur une session en conflit. "
                    f"Présence enregistrée comme EXCUSE_PARALLELE pour l'UE {s.ue_code} "
                    f"le {s.jour.isoformat()} ({s.start_time}-{s.end_time})."
                ),
                metadata_={
                    "student_matricule": student.matricule,
                    "ue_code": s.ue_code,
                    "session_id": s.id,
                    "jour": s.jour.isoformat(),
                    "start_time": str(s.start_time),
                    "end_time": str(s.end_time),
                },
            )
            db.add(msg)


def _notify_student_parallel_excuse(
    db: Session,
    student: User,
    sessions: List[SessionModel],
) -> None:
    """
    Notifie l'étudiant des présences excusées automatiquement (conflit d'horaire).
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(sessions, list)
    if not sessions:
        return

    lines = [
        f"- {s.ue_code} le {s.jour.isoformat()} ({s.start_time}-{s.end_time})"
        for s in sessions
    ]
    detail = "\n".join(lines[:8])
    if len(lines) > 8:
        detail += f"\n- ... +{len(lines) - 8} autres"

    msg = Message(
        recipient_matricule=student.matricule,
        sender_matricule=None,
        message_type="AUTO_EXCUSE_PARALLELE_STUDENT",
        title="Présences excusées automatiquement",
        body=(
            "Des conflits d'horaire ont été détectés. "
            "Les sessions suivantes ont été marquées comme EXCUSE_PARALLELE :\n"
            f"{detail}"
        ),
        metadata_={
            "session_ids": [s.id for s in sessions],
            "ue_codes": [s.ue_code for s in sessions],
        },
        created_at=utcnow(),
    )
    db.add(msg)


def _notify_secretariat_student_ue_enroll(
    db: Session,
    student: User,
    ue_code: str,
    ue_nom: Optional[str],
    source: str,
) -> None:
    """
    Notifie le secrétariat lorsqu'un étudiant s'inscrit à une UE.
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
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
            message_type="UE_STUDENT_ENROLLMENT_NOTICE",
            title="Nouvelle inscription d’un étudiant à une UE",
            body=(
                "Expéditeur : Système CEPREA\n\n"
                "Un étudiant vient de s’inscrire à une unité d’enseignement.\n\n"
                f"Étudiant : {student.prenom} {student.nom}\n"
                f"Matricule : {student.matricule}\n"
                f"UE : {ue_label}\n"
                f"Date d’inscription : {now_label}\n\n"
                "Merci d’en prendre note pour le suivi administratif."
            ),
            metadata_={
                "student_matricule": student.matricule,
                "ue_code": ue_code,
                "ue_nom": ue_nom,
                "source": source,
                "date": now_label,
            },
            created_at=utcnow(),
        )
        db.add(msg)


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


def _notify_professors_justification_submitted(
    db: Session,
    student: User,
    justif: JustificationDocument,
    presence: Presence,
    session: SessionModel,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(justif, JustificationDocument)
    assert isinstance(presence, Presence)
    assert isinstance(session, SessionModel)
    ue_obj = session.ue or db.get(UE, session.ue_code)
    ue_label = _build_ue_label(session.ue_code, ue_obj.nom if ue_obj else None)

    teacher_rows = db.query(TeacherUE).filter(TeacherUE.ue_code == session.ue_code).all()
    prof_mats = [row.user_matricule for row in teacher_rows]
    if not prof_mats:
        return

    profs = db.query(User).filter(User.matricule.in_(prof_mats)).all()
    if not profs:
        return

    heures = presence.heures_comptees
    heures_val = float(heures) if heures is not None else _session_duration_hours(session)
    heures_label = _format_hours(heures_val)

    date_label = session.jour.isoformat()
    start_label = _format_time(session.start_time)
    end_label = _format_time(session.end_time)
    pieces_label = "Fournies" if justif.fichier_ref else "Aucune"

    for prof in profs:
        body = (
            f"Expéditeur : {student.prenom} {student.nom}\n\n"
            f"Bonjour {prof.prenom},\n\n"
            f"{student.prenom} {student.nom} ({student.matricule}) a soumis une demande de justification d’absence.\n\n"
            f"UE : {ue_label}\n"
            f"Séance : {date_label} — {start_label}–{end_label}\n"
            f"Durée concernée : {heures_label} h\n"
            f"Motif déclaré : {justif.intitule}\n"
            f"Pièces jointes : {pieces_label}\n\n"
            "Merci de consulter la demande et de décider :\n\n"
            "Valider la justification\n"
            "Invalider la justification\n\n"
            "Accédez à la page dédiée pour traiter cette demande.\n\n"
            "Action : Traiter la justification"
        )
        msg = Message(
            recipient_matricule=prof.matricule,
            sender_matricule=student.matricule,
            message_type="JUSTIFICATION_SUBMITTED_TO_PROFESSOR",
            title=f"Justification d’absence à traiter — {student.prenom} {student.nom} ({ue_label})",
            body=body,
            metadata_={
                "student_matricule": student.matricule,
                "presence_id": presence.id,
                "justification_id": justif.id,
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


def _find_absence_notification_created_at(
    db: Session,
    student_matricule: str,
    presence: Presence,
) -> Optional[datetime]:
    """
    Retourne la date de notification d'absence pour une présence donnée.
    - Cherche en priorité un message explicite d'absence (session/presence match).
    - Retourne la première notification trouvée (la plus ancienne).
    """
    assert isinstance(db, Session)
    assert isinstance(student_matricule, str) and student_matricule.strip()
    assert isinstance(presence, Presence)
    rows = (
        db.query(Message.created_at, Message.metadata_)
        .filter(
            Message.recipient_matricule == student_matricule,
            Message.message_type.in_(ABSENCE_NOTIFICATION_TYPES),
        )
        .order_by(Message.created_at.asc())
        .all()
    )
    for created_at, metadata in rows:
        if not isinstance(metadata, dict):
            continue
        meta_presence_id = metadata.get("presence_id")
        if isinstance(meta_presence_id, str) and meta_presence_id == presence.id:
            return created_at
        meta_session_id = metadata.get("session_id")
        if isinstance(meta_session_id, str) and meta_session_id == presence.session_id:
            return created_at
    return None


def _assert_justification_window_open(
    db: Session,
    student: User,
    presence: Presence,
    now: datetime,
) -> None:
    """
    Règle métier:
      - Une justification peut être déposée max 7 jours après notification d'absence.
      - Fallback de compatibilité: si aucune notification n'est trouvée, on utilise
        l'horodatage de la présence.
    """
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(presence, Presence)
    assert isinstance(now, datetime)
    notification_at = _find_absence_notification_created_at(
        db=db,
        student_matricule=student.matricule,
        presence=presence,
    )
    reference_at = notification_at or presence.horodatage
    reference_at_utc = _to_utc(reference_at)
    deadline_utc = reference_at_utc + timedelta(days=JUSTIFICATION_DELAY_DAYS)
    if _to_utc(now) > deadline_utc:
        raise HTTPException(
            status_code=400,
            detail=(
                "Délai dépassé: la justification devait être soumise au plus tard le "
                f"{deadline_utc.isoformat()} (notification d'absence le {reference_at_utc.isoformat()})."
            ),
        )

# ============================================================
# 1. Profil étudiant
# ============================================================

@router.get("/me", response_model=UserOut, tags=["student"])
async def get_profile(
    current_student: User = Depends(require_student),
):
    """Retourne le profil complet de l'étudiant courant."""
    assert current_student.role == RoleEnum.ETUDIANT
    return current_student


@router.patch("/me", response_model=UserOut, tags=["student"])
async def update_profile(
    payload: UserSelfUpdate,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Mise à jour des infos personnelles.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    updated = False

    if payload.nom is not None:
        current_student.nom = normalize_nom_for_db(payload.nom)
        updated = True

    if payload.prenom is not None:
        current_student.prenom = normalize_prenom_for_db(payload.prenom)
        updated = True

    if not updated:
        return current_student

    db.commit()
    db.refresh(current_student)
    return current_student


# ============================================================
# 2. Gestion des UEs côté étudiant
# ============================================================

@router.get("/ues/available", response_model=List[UEOut], tags=["student"])
async def list_available_ues(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Liste les UEs disponibles pour l'étudiant (non encore suivies).
    """
    assert current_student.role == RoleEnum.ETUDIANT

    links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes_followed = {l.ue_code for l in links}

    if ue_codes_followed:
        ues = db.query(UE).filter(~UE.code.in_(ue_codes_followed)).all()
    else:
        ues = db.query(UE).all()

    return ues


@router.get("/ues/my", response_model=List[UEOut], tags=["student"])
async def list_my_ues(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """Liste les UEs auxquelles l'étudiant est inscrit (avec intitulé)."""
    assert current_student.role == RoleEnum.ETUDIANT

    links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in links]
    if not ue_codes:
        return []

    ues = (
        db.query(UE)
        .filter(UE.code.in_(ue_codes))
        .order_by(UE.code.asc())
        .all()
    )
    return ues


@router.post("/ues/enroll", response_model=StudentUEOut, tags=["student"])
async def enroll_in_ue(
    payload: StudentEnrollUERequest,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Inscription de l'étudiant courant à une UE.
    """
    assert current_student.role == RoleEnum.ETUDIANT
    assert isinstance(payload.ue_code, str) and payload.ue_code.strip(), "ue_code invalide"

    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    link = db.get(StudentUE, (current_student.matricule, payload.ue_code))
    if link:
        return link

    link = StudentUE(
        user_matricule=current_student.matricule,
        ue_code=payload.ue_code,
    )

    db.add(link)
    _notify_secretariat_student_ue_enroll(
        db=db,
        student=current_student,
        ue_code=payload.ue_code,
        ue_nom=ue.nom,
        source="student_self",
    )
    db.commit()
    db.refresh(link)
    return link


@router.delete("/ues/{ue_code}", status_code=status.HTTP_204_NO_CONTENT, tags=["student"])
async def unenroll_from_ue(
    ue_code: str,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Désinscription de l'étudiant courant d'une UE.
    """
    assert current_student.role == RoleEnum.ETUDIANT
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"

    link = db.get(StudentUE, (current_student.matricule, ue_code))
    if not link:
        raise HTTPException(status_code=404, detail="Inscription introuvable.")

    db.delete(link)
    db.commit()
    return None


# ============================================================
# 3. Emploi du temps & sessions
# ============================================================

@router.get("/sessions", response_model=List[SessionOut], tags=["student"])
async def list_my_sessions(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Sessions des UEs suivies sur une période.

    IMPORTANT (cohérence modèle) :
    - La période est filtrée sur SessionModel.jour (DATE), pas sur start_time (TIME).
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = now
    if end is None:
        end = now + timedelta(days=7)

    assert start < end, "La période fournie est invalide : start doit être < end."

    start_date = start.date()
    end_date = end.date()

    # Invariants simples
    assert isinstance(start_date, date) and isinstance(end_date, date)

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        return []

    # Filtre période sur jour (DATE) + tri par (jour, start_time)
    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.ue_code.in_(ue_codes),
            SessionModel.jour >= start_date,
            SessionModel.jour < end_date,
        )
        .order_by(SessionModel.jour.asc(), SessionModel.start_time.asc())
        .all()
    )

    # Assertions de cohérence interne (non critiques)
    assert isinstance(sessions, list)
    for s in sessions:
        assert s.jour is not None
        assert isinstance(s.start_time, time)
        assert isinstance(s.end_time, time)
        assert s.end_time > s.start_time

    return sessions


@router.get("/sessions/presences", response_model=List[PresenceOut], tags=["student"])
async def list_my_presences(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Liste les présences de l'étudiant sur une période.

    IMPORTANT :
    - On filtre par SessionModel.jour (DATE) car start_time est un TIME.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    q = (
        db.query(Presence)
        .join(SessionModel, Presence.session_id == SessionModel.id)
        .filter(Presence.student_matricule == current_student.matricule)
    )

    if start is not None:
        start_date = start.date()
        assert isinstance(start_date, date)
        q = q.filter(SessionModel.jour >= start_date)

    if end is not None:
        end_date = end.date()
        assert isinstance(end_date, date)
        q = q.filter(SessionModel.jour < end_date)

    presences = q.all()
    assert isinstance(presences, list)
    return presences


@router.get("/absences", response_model=List[PresenceWithSession], tags=["student"])
async def list_my_absences(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Liste les absences de l'étudiant avec les détails de séance,
    triées en ordre chronologique.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    absences = (
        db.query(Presence)
        .options(joinedload(Presence.session))
        .join(SessionModel, Presence.session_id == SessionModel.id)
        .filter(
            Presence.student_matricule == current_student.matricule,
            Presence.status.in_(
                [PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE, PresenceStatusEnum.ABSENCE_JUSTIFIEE]
            ),
        )
        .order_by(SessionModel.jour.asc(), SessionModel.start_time.asc())
        .all()
    )

    assert isinstance(absences, list)
    return absences


# ============================================================
# 4. Enregistrement de présence via SessionCode
# ============================================================

@router.post("/presences/checkin", response_model=PresenceOut, tags=["student"])
async def checkin_with_session_code(
    payload: SessionCheckinRequest,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Enregistre la présence de l'étudiant pour une session à partir d'un SessionCode.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()

    code_value = payload.session_code_id.strip()
    sc = db.get(SessionCode, code_value)
    if not sc:
        sc = (
            db.query(SessionCode)
            .filter(SessionCode.nonce == code_value)
            .order_by(SessionCode.expires_at.desc())
            .first()
        )
    if not sc:
        raise HTTPException(status_code=404, detail="Code de session invalide.")

    if _to_utc(sc.expires_at) <= now:
        raise HTTPException(status_code=400, detail="Ce code de session a expiré.")

    if sc.consumed:
        raise HTTPException(status_code=400, detail="Ce code de session a déjà été utilisé.")

    session = db.get(SessionModel, sc.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session associée introuvable.")

    enrollment = db.get(StudentUE, (current_student.matricule, session.ue_code))
    if not enrollment:
        raise HTTPException(
            status_code=403,
            detail="Vous n'êtes pas inscrit à cette UE. Impossible d'enregistrer la présence.",
        )

    presence = (
        db.query(Presence)
        .filter(
            Presence.student_matricule == current_student.matricule,
            Presence.session_id == session.id,
        )
        .first()
    )

    if presence and presence.status == PresenceStatusEnum.PRESENT:
        raise HTTPException(
            status_code=400,
            detail=(
                "Présence déjà enregistrée pour cette séance. "
                "Un second enregistrement n'est pas autorisé."
            ),
        )

    heures_comptees = _to_decimal_hours(_session_duration_hours(session))
    assert heures_comptees >= Decimal("0.00")

    if presence:
        presence.status = PresenceStatusEnum.PRESENT
        presence.heures_comptees = heures_comptees
        presence.horodatage = now
    else:
        presence = Presence(
            student_matricule=current_student.matricule,
            session_id=session.id,
            status=PresenceStatusEnum.PRESENT,
            heures_comptees=heures_comptees,
            horodatage=now,
        )
        db.add(presence)

    impacted_sessions = _apply_parallel_excuse_to_overlaps(
        db=db,
        student=current_student,
        base_session=session,
        now=now,
    )
    _notify_professors_parallel_excuse(
        db=db,
        student=current_student,
        sessions=impacted_sessions,
    )
    _notify_student_parallel_excuse(
        db=db,
        student=current_student,
        sessions=impacted_sessions,
    )

    # NB: consumed est réservé à la révocation manuelle (pas auto à chaque scan)
    db.add(sc)
    db.commit()
    db.refresh(presence)

    assert presence.status == PresenceStatusEnum.PRESENT
    return presence


# ============================================================
# 5. Justificatifs d'absence
# ============================================================

@router.post(
    "/justifications",
    response_model=JustificationDocumentOut,
    status_code=status.HTTP_201_CREATED,
    tags=["student"],
)
async def create_justification(
    payload: JustificationDocumentCreate,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """Dépose un justificatif pour une présence appartenant à l'étudiant."""
    assert current_student.role == RoleEnum.ETUDIANT
    now = utcnow()

    presence = db.get(Presence, payload.presence_id)
    if not presence:
        raise HTTPException(status_code=404, detail="Présence introuvable.")

    if presence.student_matricule != current_student.matricule:
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez déposer un justificatif que pour vos propres présences.",
        )
    if presence.status == PresenceStatusEnum.PRESENT:
        raise HTTPException(
            status_code=400,
            detail="Une présence marquée PRESENT ne peut pas être justifiée.",
        )
    _assert_justification_window_open(
        db=db,
        student=current_student,
        presence=presence,
        now=now,
    )

    # Asserts simples sur les champs texte (robustesse)
    assert isinstance(payload.fichier_ref, str) and payload.fichier_ref.strip(), "fichier_ref invalide"
    assert isinstance(payload.intitule, str) and payload.intitule.strip(), "intitule invalide"

    justif = JustificationDocument(
        presence_id=payload.presence_id,
        justif_type=payload.justif_type,
        fichier_ref=payload.fichier_ref,
        intitule=payload.intitule,
        date_depot=now,
    )

    db.add(justif)
    db.flush()

    session = presence.session or db.get(SessionModel, presence.session_id)
    if session:
        _notify_professors_justification_submitted(
            db=db,
            student=current_student,
            justif=justif,
            presence=presence,
            session=session,
        )
    db.commit()
    db.refresh(justif)
    return justif


@router.get(
    "/justifications",
    response_model=List[JustificationDocumentOut],
    tags=["student"],
)
async def list_my_justifications(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """Liste les justificatifs déposés par l'étudiant."""
    assert current_student.role == RoleEnum.ETUDIANT

    justifs = (
        db.query(JustificationDocument)
        .join(Presence, JustificationDocument.presence_id == Presence.id)
        .filter(Presence.student_matricule == current_student.matricule)
        .order_by(JustificationDocument.presence_id.asc(), JustificationDocument.date_depot.asc())
        .all()
    )

    assert isinstance(justifs, list)

    decision_rows = (
        db.query(Message.message_type, Message.created_at, Message.metadata_)
        .filter(
            Message.recipient_matricule == current_student.matricule,
            Message.message_type.in_(["JUSTIFICATION_APPROVED", "JUSTIFICATION_REJECTED"]),
        )
        .order_by(Message.created_at.asc())
        .all()
    )

    messages_by_presence: Dict[str, List[tuple[datetime, str, Optional[str]]]] = {}
    for message_type, created_at, metadata in decision_rows:
        if not isinstance(metadata, dict):
            continue
        presence_id = metadata.get("presence_id")
        if not isinstance(presence_id, str) or not presence_id.strip():
            continue
        comment: Optional[str] = None
        if message_type == "JUSTIFICATION_REJECTED":
            raw_comment = metadata.get("commentaire_professeur")
            if isinstance(raw_comment, str):
                cleaned = raw_comment.strip()
                if cleaned:
                    comment = cleaned
        messages_by_presence.setdefault(presence_id, []).append((created_at, message_type, comment))

    justifs_by_presence: Dict[str, List[JustificationDocument]] = {}
    for justif in justifs:
        justifs_by_presence.setdefault(justif.presence_id, []).append(justif)

    decision_by_justif: Dict[str, str] = {}
    decision_comment_by_justif: Dict[str, Optional[str]] = {}
    for presence_id, items in justifs_by_presence.items():
        for index, justif in enumerate(items):
            window_start = justif.date_depot
            window_end = items[index + 1].date_depot if index + 1 < len(items) else None
            decision = "PENDING"
            decision_comment: Optional[str] = None

            for created_at, message_type, comment in messages_by_presence.get(presence_id, []):
                if created_at < window_start:
                    continue
                if window_end is not None and created_at >= window_end:
                    break
                if message_type == "JUSTIFICATION_APPROVED":
                    decision = "APPROVED"
                    decision_comment = None
                elif message_type == "JUSTIFICATION_REJECTED":
                    decision = "REJECTED"
                    decision_comment = comment

            decision_by_justif[justif.id] = decision
            decision_comment_by_justif[justif.id] = decision_comment

    ordered = sorted(justifs, key=lambda j: j.date_depot, reverse=True)
    return [
        {
            "id": justif.id,
            "presence_id": justif.presence_id,
            "justif_type": justif.justif_type,
            "fichier_ref": justif.fichier_ref,
            "intitule": justif.intitule,
            "date_depot": justif.date_depot,
            "decision_status": decision_by_justif.get(justif.id, "PENDING"),
            "decision_comment": decision_comment_by_justif.get(justif.id),
        }
        for justif in ordered
    ]


# ============================================================
# 6. Statistiques personnelles de l'étudiant
# ============================================================

@router.get("/stats", response_model=ReportOut, tags=["student"])
async def get_personal_stats(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Statistiques personnelles sur une période (DATETIME).

    IMPORTANT :
    - Filtre sur (jour + start_time) pour refléter précisément la période.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = _academic_year_start(now)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        heures_inscrites = ZERO_HOURS
        heures_suivies = ZERO_HOURS
        heures_excusees_parallele = ZERO_HOURS
        heures_abs_justifiees = ZERO_HOURS
        heures_abs_non_justifiees = ZERO_HOURS
    else:
        sessions = (
            db.query(SessionModel)
            .filter(SessionModel.ue_code.in_(ue_codes))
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

        heures_inscrites = _sum_session_hours(sessions)
        session_ids = [s.id for s in sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(
                    Presence.student_matricule == current_student.matricule,
                    Presence.session_id.in_(session_ids),
                )
                .all()
            )

        heures_suivies = ZERO_HOURS
        heures_excusees_parallele = ZERO_HOURS
        heures_abs_justifiees = ZERO_HOURS
        heures_abs_non_justifiees = ZERO_HOURS

        for p in presences:
            h = p.heures_comptees or ZERO_HOURS
            assert h >= ZERO_HOURS
            if p.status == PresenceStatusEnum.PRESENT:
                heures_suivies += h
            elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
                heures_excusees_parallele += h
            elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                heures_abs_justifiees += h
            elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
                heures_abs_non_justifiees += h

    report_payload = {
        "id": str(uuid.uuid4()),
        "scope": "ETUDIANT",
        "student_matricule": current_student.matricule,
        "ue_code": None,
        "periode_debut": start,
        "periode_fin": end,
        "heures_inscrites": heures_inscrites,
        "heures_suivies": heures_suivies,
        "heures_excusees_parallele": heures_excusees_parallele,
        "heures_abs_justifiees": heures_abs_justifiees,
        "heures_abs_non_justifiees": heures_abs_non_justifiees,
        "par_type_cm": None,
        "par_type_tp": None,
        "generated_by": current_student.matricule,
        "date_generation": utcnow(),
    }

    return report_payload


@router.get("/stats/by-ue", response_model=List[StudentUeStats], tags=["student"])
async def get_personal_stats_by_ue(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées par UE sur une période (DATETIME).

    IMPORTANT :
    - Filtre sur (jour + start_time) pour refléter précisément la période.
    - UE title = UE.nom (pas intitule)
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = _academic_year_start(now)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        return []

    sessions = (
        db.query(SessionModel)
        .filter(SessionModel.ue_code.in_(ue_codes))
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

    ue_sessions_map = {}
    for s in sessions:
        ue_sessions_map.setdefault(s.ue_code, []).append(s)

    results: List[StudentUeStats] = []

    for ue_code, ue_sessions in ue_sessions_map.items():
        heures_inscrites = _sum_session_hours(ue_sessions)
        session_ids = [s.id for s in ue_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(
                    Presence.student_matricule == current_student.matricule,
                    Presence.session_id.in_(session_ids),
                )
                .all()
            )

        heures_suivies = ZERO_HOURS
        heures_excusees_parallele = ZERO_HOURS
        heures_abs_justifiees = ZERO_HOURS
        heures_abs_non_justifiees = ZERO_HOURS

        for p in presences:
            h = p.heures_comptees or ZERO_HOURS
            assert h >= ZERO_HOURS
            if p.status == PresenceStatusEnum.PRESENT:
                heures_suivies += h
            elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
                heures_excusees_parallele += h
            elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                heures_abs_justifiees += h
            elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
                heures_abs_non_justifiees += h

        ue_obj = db.get(UE, ue_code)
        ue_intitule = ue_obj.nom if ue_obj else None  # IMPORTANT : champ = nom
        bloc = getattr(ue_obj, "bloc", None) if ue_obj else None

        results.append(
            StudentUeStats(
                ue_code=ue_code,
                ue_intitule=ue_intitule,
                bloc=str(bloc) if bloc is not None else None,
                heures_inscrites=heures_inscrites,
                heures_suivies=heures_suivies,
                heures_excusees_parallele=heures_excusees_parallele,
                heures_abs_justifiees=heures_abs_justifiees,
                heures_abs_non_justifiees=heures_abs_non_justifiees,
            )
        )

    return results


@router.get("/stats/by-ue/series", response_model=List[StudentUePresenceSeries], tags=["student"])
async def get_personal_stats_by_ue_series(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    granularity: str = "day",
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Séries temporelles par UE (présences/absences par statut) pour l'étudiant courant.

    - granularity: "day" (default) | "week" | "month" | "academic_year"
    - une session sans présence est comptée comme ABSENCE_NON_JUSTIFIEE
    """
    assert current_student.role == RoleEnum.ETUDIANT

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

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        return []

    # Nom des UEs (pour affichage)
    ue_rows = db.query(UE.code, UE.nom).filter(UE.code.in_(ue_codes)).all()
    ue_name_by_code = {code: nom for code, nom in ue_rows}

    # Sessions des UEs autorisées + filtres période (datetime)
    sessions = (
        db.query(SessionModel)
        .filter(SessionModel.ue_code.in_(ue_codes))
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

    series_by_ue: Dict[str, Dict[date, Dict[str, int]]] = {code: {} for code in ue_codes}

    if sessions:
        session_ids = [s.id for s in sessions]
        presences = (
            db.query(Presence)
            .filter(
                Presence.student_matricule == current_student.matricule,
                Presence.session_id.in_(session_ids),
            )
            .all()
        )
        presence_by_session = {p.session_id: p for p in presences}

        for s in sessions:
            presence = presence_by_session.get(s.id)
            status = presence.status if presence else PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE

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
                entry = {
                    "present": 0,
                    "excuse_parallele": 0,
                    "absence_justifiee": 0,
                    "absence_non_justifiee": 0,
                }
                by_date[bucket_date] = entry

            if status == PresenceStatusEnum.PRESENT:
                entry["present"] += 1
            elif status == PresenceStatusEnum.EXCUSE_PARALLELE:
                entry["excuse_parallele"] += 1
            elif status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                entry["absence_justifiee"] += 1
            else:
                entry["absence_non_justifiee"] += 1

    results: List[StudentUePresenceSeries] = []
    for ue_code in sorted(series_by_ue.keys()):
        points_map = series_by_ue.get(ue_code, {})
        points = [
            StudentUePresencePoint(
                date=point_date,
                present=vals["present"],
                excuse_parallele=vals["excuse_parallele"],
                absence_justifiee=vals["absence_justifiee"],
                absence_non_justifiee=vals["absence_non_justifiee"],
            )
            for point_date, vals in sorted(points_map.items(), key=lambda item: item[0])
        ]

        results.append(
            StudentUePresenceSeries(
                ue_code=ue_code,
                ue_intitule=ue_name_by_code.get(ue_code),
                points=points,
            )
        )

    return results
