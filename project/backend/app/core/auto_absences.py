from __future__ import annotations

# ============================================================
# Standard library
# ============================================================
import logging
import os
from datetime import datetime, timedelta, time
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional
from zoneinfo import ZoneInfo

# ============================================================
# Third-party libraries
# ============================================================
from sqlalchemy.orm import Session

# ============================================================
# Database
# ============================================================
from app.database.database import SessionLocal

# ============================================================
# Models
# ============================================================
from app.schema.models import (
    Message,
    Presence,
    PresenceStatusEnum,
    Session as SessionModel,
    StudentUE,
    UE,
    User,
    utcnow,
)


logger = logging.getLogger(__name__)

TZ_BRUSSELS = ZoneInfo(os.getenv("APP_TIMEZONE", "Europe/Brussels"))

AUTO_ABSENCE_LOOKBACK_DAYS = int(os.getenv("AUTO_ABSENCE_LOOKBACK_DAYS", "7"))
AUTO_ABSENCE_GRACE_MINUTES = int(os.getenv("AUTO_ABSENCE_GRACE_MINUTES", "0"))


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


def _session_duration_hours(session: SessionModel) -> float:
    assert isinstance(session, SessionModel)
    if session.duree_heures is not None:
        return float(session.duree_heures)

    start_dt = datetime.combine(session.jour, session.start_time)
    end_dt = datetime.combine(session.jour, session.end_time)
    if end_dt < start_dt:
        end_dt += timedelta(days=1)
    return max((end_dt - start_dt).total_seconds() / 3600, 0.0)


def _session_end_dt_local(session: SessionModel) -> datetime:
    assert isinstance(session, SessionModel)
    start_dt = datetime.combine(session.jour, session.start_time, tzinfo=TZ_BRUSSELS)
    end_dt = datetime.combine(session.jour, session.end_time, tzinfo=TZ_BRUSSELS)
    if end_dt < start_dt:
        end_dt += timedelta(days=1)
    return end_dt


def _notify_student_absence_auto_recorded(
    db: Session,
    student: User,
    session: SessionModel,
    heures_val: float,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(session, SessionModel)
    assert isinstance(heures_val, (int, float)) and heures_val >= 0
    ue_obj = session.ue or db.get(UE, session.ue_code)
    ue_label = _build_ue_label(session.ue_code, ue_obj.nom if ue_obj else None)
    date_label = session.jour.isoformat()
    start_label = _format_time(session.start_time)
    end_label = _format_time(session.end_time)
    heures_label = _format_hours(heures_val)

    body = (
        "Expéditeur : Secrétariat\n\n"
        f"Bonjour {student.prenom},\n\n"
        "Vous ne vous êtes pas marqué présent pour la séance suivante :\n\n"
        f"UE : {ue_label}\n"
        f"Date : {date_label}\n"
        f"Horaire : {start_label}–{end_label}\n"
        f"Absence enregistrée : {heures_label} h\n\n"
        "Si vous disposez d’un motif valable, merci de soumettre une justification "
        "dans le délai prévu.\n\n"
        "Attention : à défaut, cette absence sera comptabilisée comme non justifiée.\n\n"
        "Action : Soumettre une justification"
    )

    msg = Message(
        recipient_matricule=student.matricule,
        sender_matricule=None,
        message_type="ABSENCE_AUTO_RECORDED",
        title="Absence enregistrée — action requise",
        body=body,
        metadata_={
            "student_matricule": student.matricule,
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


def auto_record_absences_for_session(
    *,
    db: Session,
    session: SessionModel,
    now_local: Optional[datetime] = None,
    grace_minutes: Optional[int] = None,
    notify: bool = True,
) -> List[Presence]:
    assert isinstance(db, Session)
    assert isinstance(session, SessionModel)
    if now_local is not None:
        assert isinstance(now_local, datetime)
    if grace_minutes is not None:
        assert isinstance(grace_minutes, int) and grace_minutes >= 0
    if now_local is None:
        now_local = datetime.now(TZ_BRUSSELS)
    grace = AUTO_ABSENCE_GRACE_MINUTES if grace_minutes is None else grace_minutes

    end_dt = _session_end_dt_local(session)
    if now_local < end_dt + timedelta(minutes=grace):
        return []

    enrollments = (
        db.query(StudentUE.user_matricule)
        .filter(StudentUE.ue_code == session.ue_code)
        .all()
    )
    student_mats = [row[0] for row in enrollments]
    if not student_mats:
        return []

    existing = (
        db.query(Presence)
        .filter(
            Presence.session_id == session.id,
            Presence.student_matricule.in_(student_mats),
        )
        .all()
    )
    existing_mats = {p.student_matricule for p in existing}

    heures_dec = Decimal(str(_session_duration_hours(session))).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    heures_val = float(heures_dec)

    created: List[Presence] = []
    for mat in student_mats:
        if mat in existing_mats:
            continue

        # Si présence PRESENT sur une session en conflit, on applique EXCUSE_PARALLELE
        present_overlap = (
            db.query(Presence)
            .join(SessionModel, Presence.session_id == SessionModel.id)
            .filter(
                Presence.student_matricule == mat,
                Presence.status == PresenceStatusEnum.PRESENT,
                SessionModel.jour == session.jour,
                SessionModel.start_time < session.end_time,
                SessionModel.end_time > session.start_time,
                SessionModel.id != session.id,
            )
            .first()
        )

        status = (
            PresenceStatusEnum.EXCUSE_PARALLELE
            if present_overlap
            else PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE
        )

        presence = Presence(
            student_matricule=mat,
            session_id=session.id,
            status=status,
            heures_comptees=heures_dec,
            horodatage=utcnow(),
        )
        db.add(presence)
        created.append(presence)

        if notify and status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
            student = db.get(User, mat)
            if student:
                _notify_student_absence_auto_recorded(
                    db=db,
                    student=student,
                    session=session,
                    heures_val=heures_val,
                )

    return created


def run_auto_absence_once() -> int:
    """
    Traite automatiquement les sessions terminées et crée les absences manquantes.
    Retourne le nombre de présences créées.
    """
    db = SessionLocal()
    created_count = 0
    try:
        now_local = datetime.now(TZ_BRUSSELS)
        start_date = (now_local - timedelta(days=AUTO_ABSENCE_LOOKBACK_DAYS)).date()
        end_date = now_local.date()

        sessions = (
            db.query(SessionModel)
            .filter(
                SessionModel.jour >= start_date,
                SessionModel.jour <= end_date,
            )
            .all()
        )

        for session in sessions:
            created = auto_record_absences_for_session(
                db=db,
                session=session,
                now_local=now_local,
                notify=True,
            )
            if created:
                created_count += len(created)
                db.commit()
            else:
                db.rollback()

        if created_count:
            logger.info("[AUTO_ABSENCE] presences créées: %s", created_count)
        return created_count
    except Exception:
        db.rollback()
        logger.exception("[AUTO_ABSENCE] erreur lors du traitement")
        raise
    finally:
        db.close()


async def auto_absence_loop(interval_seconds: int) -> None:
    """
    Boucle asynchrone déclenchée au startup pour lancer l'auto-absence.
    """
    import asyncio

    assert isinstance(interval_seconds, int) and interval_seconds > 0
    while True:
        try:
            run_auto_absence_once()
        except Exception:
            # Erreur déjà loggée, on continue
            pass
        await asyncio.sleep(interval_seconds)
