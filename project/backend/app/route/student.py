# app/route/student.py
"""
Routes liées au rôle ETUDIANT dans CEPREA.
"""

# ============================================================
# Standard library
# ============================================================
from datetime import datetime, date, time, timedelta
from typing import List, Optional

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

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
    Presence,
    PresenceStatusEnum,
    Report,
    RoleEnum,
    Session as SessionModel,
    SessionCode,
    StudentUE,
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

# ============================================================
# Fonctions utilitaires de normalisation (cohérentes avec auth.py)
# ============================================================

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

    sc = db.get(SessionCode, payload.session_code_id)
    if not sc:
        raise HTTPException(status_code=404, detail="Code de session invalide.")

    if sc.expires_at <= now:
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

    heures_comptees = float(session.duree_heures or 0.0)
    assert heures_comptees >= 0.0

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

    presence = db.get(Presence, payload.presence_id)
    if not presence:
        raise HTTPException(status_code=404, detail="Présence introuvable.")

    if presence.student_matricule != current_student.matricule:
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez déposer un justificatif que pour vos propres présences.",
        )

    # Asserts simples sur les champs texte (robustesse)
    assert isinstance(payload.fichier_ref, str) and payload.fichier_ref.strip(), "fichier_ref invalide"
    assert isinstance(payload.intitule, str) and payload.intitule.strip(), "intitule invalide"

    justif = JustificationDocument(
        presence_id=payload.presence_id,
        justif_type=payload.justif_type,
        fichier_ref=payload.fichier_ref,
        intitule=payload.intitule,
        date_depot=utcnow(),
    )

    db.add(justif)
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
        .all()
    )

    assert isinstance(justifs, list)
    return justifs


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
    Statistiques personnelles sur une période (DATE).

    IMPORTANT :
    - La période filtre SessionModel.jour (DATE)
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = datetime(now.year, 9, 1, tzinfo=now.tzinfo)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    start_date = start.date()
    end_date = end.date()

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        heures_inscrites = 0.0
        heures_suivies = 0.0
        heures_excusees_parallele = 0.0
        heures_abs_justifiees = 0.0
        heures_abs_non_justifiees = 0.0
    else:
        sessions = (
            db.query(SessionModel)
            .filter(
                SessionModel.ue_code.in_(ue_codes),
                SessionModel.jour >= start_date,
                SessionModel.jour < end_date,
            )
            .all()
        )

        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in sessions))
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

        heures_suivies = 0.0
        heures_excusees_parallele = 0.0
        heures_abs_justifiees = 0.0
        heures_abs_non_justifiees = 0.0

        for p in presences:
            h = float(p.heures_comptees or 0.0)
            assert h >= 0.0
            if p.status == PresenceStatusEnum.PRESENT:
                heures_suivies += h
            elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
                heures_excusees_parallele += h
            elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                heures_abs_justifiees += h
            elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
                heures_abs_non_justifiees += h

    report = Report(
        scope="ETUDIANT",
        student_matricule=current_student.matricule,
        ue_code=None,
        periode_debut=start,
        periode_fin=end,
        heures_inscrites=heures_inscrites,
        heures_suivies=heures_suivies,
        heures_excusees_parallele=heures_excusees_parallele,
        heures_abs_justifiees=heures_abs_justifiees,
        heures_abs_non_justifiees=heures_abs_non_justifiees,
        generated_by=current_student.matricule,
    )

    assert report.scope == "ETUDIANT"
    assert report.student_matricule == current_student.matricule
    assert report.heures_inscrites >= 0.0
    assert report.heures_suivies >= 0.0

    db.add(report)
    db.commit()
    db.refresh(report)
    return report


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
        start = datetime(now.year, 9, 1, tzinfo=now.tzinfo)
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
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in ue_sessions))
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

        heures_suivies = 0.0
        heures_excusees_parallele = 0.0
        heures_abs_justifiees = 0.0
        heures_abs_non_justifiees = 0.0

        for p in presences:
            h = float(p.heures_comptees or 0.0)
            assert h >= 0.0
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
    Séries temporelles par UE (présents vs absents) pour l'étudiant courant.

    - granularity: "day" (default) | "week" | "month" | "academic_year"
    - absent = toute séance sans présence PRESENT (inclut absences justifiées / non justifiées / non pointées)
    """
    assert current_student.role == RoleEnum.ETUDIANT

    if granularity not in ("day", "week", "month", "academic_year"):
        raise HTTPException(status_code=400, detail="granularity invalide (day|week|month|academic_year)")

    now = utcnow()
    if start is None:
        start = datetime(now.year, 9, 1, tzinfo=now.tzinfo)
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

    series_by_ue = {code: {} for code in ue_codes}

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
            is_present = presence is not None and presence.status == PresenceStatusEnum.PRESENT
            present = 1 if is_present else 0
            absent = 0 if is_present else 1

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
                by_date[bucket_date] = {"present": present, "absent": absent}
            else:
                entry["present"] += present
                entry["absent"] += absent

    results: List[StudentUePresenceSeries] = []
    for ue_code in sorted(series_by_ue.keys()):
        points_map = series_by_ue.get(ue_code, {})
        points = [
            StudentUePresencePoint(
                date=point_date,
                present=vals["present"],
                absent=vals["absent"],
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
