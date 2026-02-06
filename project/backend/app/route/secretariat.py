# app/route/secretariat.py
"""
Routes liées au rôle SECRETARIAT dans CEPREA.

Objectifs principaux :
1) Gestion des UEs (CRUD)
2) Gestion du planning (création de sessions)
3) Consultation des présences (filtres : étudiant, UE, période, optionnellement fenêtre horaire)
4) Rapports globaux (scope = 'GLOBAL') sur une période (dates) + optionnellement fenêtre horaire
5) Rapports par étudiant (scope = 'ETUDIANT') sur une période (dates) + optionnellement fenêtre horaire

Hypothèses IMPORTANTES (alignées avec ton choix métier) :
- SessionModel.jour : Date (YYYY-MM-DD en base)
- SessionModel.start_time / end_time : Time (HH:MM:SS en base)
=> Les filtres "par période" se font sur 'jour' (dates),
   et les filtres "par horaires" se font sur start_time/end_time (heures).

NOTA :
- Le code ci-dessous est écrit pour être robuste :
  - validation de période
  - validation fenêtre horaire
  - filtre "overlap" (chevauchement) quand heure_min & heure_max sont fournis
"""
from __future__ import annotations

# ============================================================
# Standard library
# ============================================================
import csv
import io
from datetime import date, datetime, time, timedelta
from typing import Dict, List, Optional, Tuple

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

# ============================================================
# Application core
# ============================================================
from app.core.deps import require_secretariat

# ============================================================
# Database
# ============================================================
from app.database.database import get_db

# ============================================================
# Application models
# ============================================================
from app.schema.models import (
    Location,
    Presence,
    PresenceStatusEnum,
    Report,
    RoleEnum,
    Session as SessionModel,
    StudentUE,
    TeacherUE,
    UE,
    User,
)

# ============================================================
# Schemas (Pydantic)
# ============================================================
from app.schema.schema import (
    GlobalBlocStats,
    GlobalUeStats,
    PresenceOut,
    ReportOut,
    SessionCreate,
    SessionOut,
    SessionUpdate,
    StudentUECreate,
    StudentUEOut,
    StudentUeStatsForSecretariat,
    TeacherUECreate,
    TeacherUEOut,
    UECreate,
    UEOut,
    UEUpdate,
)


router = APIRouter()

# ============================================================
# ASSETS (helpers utilitaires internes)
# ============================================================

def _assert_valid_period(start: datetime, end: datetime) -> Tuple[date, date]:
    """
    Valide la période [start, end[ et renvoie (start_date, end_date).

    Pourquoi :
    - Les sessions sont stockées avec 'jour' (DATE).
    - Les rapports sont par période de dates.
    """
    if start is None or end is None:
        raise HTTPException(status_code=400, detail="start et end sont requis.")
    if start >= end:
        raise HTTPException(status_code=400, detail="Période invalide : start doit être strictement < end.")

    return start.date(), end.date()


def _assert_valid_time_window(heure_min: Optional[time], heure_max: Optional[time]) -> None:
    """
    Valide la fenêtre horaire.
    - Si les deux sont fournies, on impose heure_min < heure_max.
    - Si une seule est fournie, c'est accepté (filtre partiel).
    """
    if heure_min is not None and heure_max is not None:
        if heure_min >= heure_max:
            raise HTTPException(
                status_code=400,
                detail="Fenêtre horaire invalide : heure_min doit être strictement < heure_max.",
            )


def _apply_period_and_time_window(
    q,
    start_date: date,
    end_date: date,
    heure_min: Optional[time],
    heure_max: Optional[time],
):
    """
    Applique :
      1) filtre période sur SessionModel.jour : [start_date, end_date[
      2) filtre optionnel sur les heures (TIME)

    Convention choisie pour la fenêtre horaire (recommandée) :
    - Si heure_min et heure_max sont fournis, on garde les sessions qui CHEVAUCHENT la fenêtre :
        session.end_time > heure_min AND session.start_time < heure_max
      (ex: fenêtre 18-20, cours 19-21 -> inclus)

    - Si seulement heure_min : on garde les sessions dont end_time > heure_min
    - Si seulement heure_max : on garde les sessions dont start_time < heure_max
    """
    # Période par dates
    q = q.filter(SessionModel.jour >= start_date, SessionModel.jour < end_date)

    # Fenêtre horaire optionnelle
    if heure_min is not None and heure_max is not None:
        q = q.filter(SessionModel.end_time > heure_min, SessionModel.start_time < heure_max)
    elif heure_min is not None:
        q = q.filter(SessionModel.end_time > heure_min)
    elif heure_max is not None:
        q = q.filter(SessionModel.start_time < heure_max)

    return q


def _sessions_in_scope(
    db: Session,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    ue_codes: Optional[List[str]] = None,
):
    """
    Récupère les sessions dans la période (dates) + fenêtre horaire optionnelle.
    Permet aussi de restreindre à une liste d'UE (utile pour rapport étudiant).
    """
    start_date, end_date = _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    q = db.query(SessionModel)

    if ue_codes:
        q = q.filter(SessionModel.ue_code.in_(ue_codes))

    q = _apply_period_and_time_window(q, start_date, end_date, heure_min, heure_max)
    return q.all()


def _aggregate_presence_hours(presences: List[Presence]) -> Dict[str, float]:
    """
    Agrège les heures comptées en fonction du statut.
    """
    heures_suivies = 0.0
    heures_excusees_parallele = 0.0
    heures_abs_justifiees = 0.0
    heures_abs_non_justifiees = 0.0

    for p in presences:
        h = float(p.heures_comptees or 0.0)
        if p.status == PresenceStatusEnum.PRESENT:
            heures_suivies += h
        elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
            heures_excusees_parallele += h
        elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
            heures_abs_justifiees += h
        elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
            heures_abs_non_justifiees += h

    return {
        "heures_suivies": heures_suivies,
        "heures_excusees_parallele": heures_excusees_parallele,
        "heures_abs_justifiees": heures_abs_justifiees,
        "heures_abs_non_justifiees": heures_abs_non_justifiees,
    }


# ============================================================
# 1. CRUD UEs
# ============================================================

@router.get("/ues", response_model=List[UEOut], tags=["secretariat"])
async def list_ues(
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Liste toutes les UEs.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT
    return db.query(UE).order_by(UE.code.asc()).all()

@router.get("/ues/{code}", response_model=UEOut, tags=["secretariat"])
async def get_ue(
    code: str,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Détail d'une UE.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT
    ue = db.get(UE, code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")
    return ue

@router.post("/ues", response_model=UEOut, tags=["secretariat"])
async def create_ue(
    payload: UECreate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Crée une nouvelle UE.

    Invariants :
      - le code de l'UE doit être unique.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    existing = db.get(UE, payload.code)
    if existing:
        raise HTTPException(status_code=400, detail="UE existe déjà.")

    ue = UE(**payload.model_dump())
    db.add(ue)
    db.commit()
    db.refresh(ue)
    return ue


@router.patch("/ues/{code}", response_model=UEOut, tags=["secretariat"])
async def update_ue(
    code: str,
    payload: UEUpdate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Met à jour une UE existante.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    ue = db.get(UE, code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(ue, field, value)

    db.commit()
    db.refresh(ue)
    return ue


@router.delete("/ues/{code}", tags=["secretariat"])
async def delete_ue(
    code: str,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Supprime une UE.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    ue = db.get(UE, code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    db.delete(ue)
    db.commit()
    return {"detail": "UE supprimée."}


# ============================================================
# 2. Inscriptions & affectations
# ============================================================

@router.post("/student-ues", response_model=StudentUEOut, tags=["secretariat"])
async def enroll_student_ue(
    payload: StudentUECreate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Inscrit un étudiant à une UE (vue secrétariat).

    Invariants :
      - l'étudiant doit exister et être de rôle ETUDIANT
      - l'UE doit exister
      - le lien ne doit pas déjà exister (sinon on le renvoie simplement)
    """
    student = db.get(User, payload.user_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    link = db.get(StudentUE, (payload.user_matricule, payload.ue_code))
    if link:
        return link

    link = StudentUE(**payload.model_dump())
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


@router.post("/teacher-ues", response_model=TeacherUEOut, tags=["secretariat"])
async def assign_teacher_ue(
    payload: TeacherUECreate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Associe un professeur à une UE.
    """
    prof = db.get(User, payload.user_matricule)
    if not prof or prof.role != RoleEnum.PROFESSEUR:
        raise HTTPException(status_code=404, detail="Professeur introuvable ou rôle incorrect.")

    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    link = db.get(TeacherUE, (payload.user_matricule, payload.ue_code))
    if link:
        return link

    link = TeacherUE(**payload.model_dump())
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


# ============================================================
# 3. Création de sessions de cours
# ============================================================

@router.post("/sessions", response_model=SessionOut, tags=["secretariat"])
async def create_session(
    payload: SessionCreate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Crée une session de cours (jour, horaire, salle, professeur, UE).

    Invariants :
      - l'UE doit exister
      - le professeur doit exister et être PROFESSEUR
      - end_time doit être > start_time
    """
    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    # Validation horaire (métier)
    if payload.end_time <= payload.start_time:
        raise HTTPException(status_code=400, detail="end_time doit être strictement > start_time.")

    data = payload.model_dump(exclude_unset=True)

    location_nom = data.pop("location_nom", None)

    # Règle simple : si distance, on force une valeur stable
    if data.get("is_distance"):
        data["location_nom"] = None
    else:
        if not location_nom:
            raise HTTPException(status_code=400, detail="location_nom est requis si la session n’est pas à distance.")
        # Optionnel mais recommandé: vérifier que la location existe
        loc = db.get(Location, location_nom)
        if not loc:
            raise HTTPException(status_code=404, detail="Location introuvable.")
        data["location_nom"] = location_nom

    session = SessionModel(**data)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/sessions", response_model=List[SessionOut], tags=["secretariat"])
async def list_sessions(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    ue_code: Optional[str] = None,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Liste les sessions sur une période (dates) + fenêtre horaire optionnelle.
    Si start/end ne sont pas fournis, on prend [aujourd'hui, aujourd'hui+7j[.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    now = datetime.now()
    if start is None and end is None:
        start = now
        end = now + timedelta(days=7)
    elif start is None or end is None:
        raise HTTPException(status_code=400, detail="Fournis start ET end ensemble (période).")

    start_date, end_date = _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    q = db.query(SessionModel)
    if ue_code:
        q = q.filter(SessionModel.ue_code == ue_code)

    q = _apply_period_and_time_window(q, start_date, end_date, heure_min, heure_max)
    return q.order_by(SessionModel.jour.asc(), SessionModel.start_time.asc()).all()


@router.get("/sessions/{session_id}", response_model=SessionOut, tags=["secretariat"])
async def get_session_detail(
    session_id: str,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Détail d'une session.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT
    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")
    return session


@router.patch("/sessions/{session_id}", response_model=SessionOut, tags=["secretariat"])
async def update_session(
    session_id: str,
    payload: SessionUpdate,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Met à jour une session.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")

    data = payload.model_dump(exclude_unset=True)
    if not data:
        return session

    # Validation horaire si nécessaire
    new_start = data.get("start_time", session.start_time)
    new_end = data.get("end_time", session.end_time)
    if new_start and new_end and new_end <= new_start:
        raise HTTPException(status_code=400, detail="end_time doit être strictement > start_time.")

    # Gestion distance / location
    if "is_distance" in data and data["is_distance"] is True:
        data["location_nom"] = None
    elif "location_nom" in data and data["location_nom"]:
        loc = db.get(Location, data["location_nom"])
        if not loc:
            raise HTTPException(status_code=404, detail="Location introuvable.")

    for field, value in data.items():
        setattr(session, field, value)

    db.commit()
    db.refresh(session)
    return session


@router.delete("/sessions/{session_id}", tags=["secretariat"])
async def delete_session(
    session_id: str,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Supprime une session.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT
    session = db.get(SessionModel, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session introuvable.")
    db.delete(session)
    db.commit()
    return {"detail": "Session supprimée."}



# ============================================================
# 4. Consultation globale des présences
# ============================================================

@router.get("/presences", response_model=List[PresenceOut], tags=["secretariat"])
async def list_presences(
    student_matricule: Optional[str] = None,
    ue_code: Optional[str] = None,
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Consultation globale des présences avec filtres :
      - par étudiant (student_matricule)
      - par UE (ue_code)
      - par période [start, end[ (DATES via SessionModel.jour)
      - optionnellement par fenêtre horaire (TIME) : heure_min / heure_max
    """
    q = db.query(Presence).join(SessionModel, Presence.session_id == SessionModel.id)

    if student_matricule:
        q = q.filter(Presence.student_matricule == student_matricule)
    if ue_code:
        q = q.filter(SessionModel.ue_code == ue_code)

    if start and end:
        start_date, end_date = _assert_valid_period(start, end)
        _assert_valid_time_window(heure_min, heure_max)
        q = _apply_period_and_time_window(q, start_date, end_date, heure_min, heure_max)
    elif start or end:
        raise HTTPException(status_code=400, detail="Fournis start ET end ensemble (période).")

    return q.all()


# ============================================================
# 5. Rapports globaux (scope = 'GLOBAL')
# ============================================================

@router.post("/reports/global", response_model=ReportOut, tags=["secretariat"])
async def generate_global_report(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Génère un rapport global (scope = 'GLOBAL') pour la période [start, end[.
    Optionnellement filtre sur une fenêtre horaire.

    - start/end : servent à définir l'intervalle de dates (via .date())
    - heure_min/heure_max : fenêtre horaire (TIME) facultative
    """
    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max)

    heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in sessions))
    session_ids = [s.id for s in sessions]

    presences: List[Presence] = []
    if session_ids:
        presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

    agg = _aggregate_presence_hours(presences)

    report = Report(
        scope="GLOBAL",
        student_matricule=None,
        ue_code=None,
        periode_debut=start,
        periode_fin=end,
        heures_inscrites=heures_inscrites,
        heures_suivies=agg["heures_suivies"],
        heures_excusees_parallele=agg["heures_excusees_parallele"],
        heures_abs_justifiees=agg["heures_abs_justifiees"],
        heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
        generated_by=current_sec.matricule,
    )

    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.post("/reports/global/by-ue", response_model=List[GlobalUeStats], tags=["secretariat"])
async def generate_global_report_by_ue(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR UE sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max)

    ue_sessions_map: Dict[str, List[SessionModel]] = {}
    for s in sessions:
        ue_sessions_map.setdefault(s.ue_code, []).append(s)

    results: List[GlobalUeStats] = []

    for ue_code, ue_sessions in ue_sessions_map.items():
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in ue_sessions))
        session_ids = [s.id for s in ue_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

        agg = _aggregate_presence_hours(presences)

        ue_obj = db.get(UE, ue_code)
        ue_intitule = ue_obj.nom if ue_obj else None  # IMPORTANT : champ = nom
        bloc = getattr(ue_obj, "bloc", None) if ue_obj else None

        results.append(
            GlobalUeStats(
                ue_code=ue_code,
                ue_intitule=ue_intitule,
                bloc=str(bloc) if bloc is not None else None,
                heures_inscrites=heures_inscrites,
                heures_suivies=agg["heures_suivies"],
                heures_excusees_parallele=agg["heures_excusees_parallele"],
                heures_abs_justifiees=agg["heures_abs_justifiees"],
                heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
            )
        )

    return results


@router.post("/reports/global/by-bloc", response_model=List[GlobalBlocStats], tags=["secretariat"])
async def generate_global_report_by_bloc(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR BLOC (UE.bloc) sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max)

    ue_cache: Dict[str, Optional[UE]] = {}
    bloc_stats: Dict[str, Dict[str, object]] = {}

    for s in sessions:
        ue_code = s.ue_code
        if ue_code not in ue_cache:
            ue_cache[ue_code] = db.get(UE, ue_code)

        ue_obj = ue_cache[ue_code]
        bloc_val = getattr(ue_obj, "bloc", "INCONNU") if ue_obj else "INCONNU"
        bloc_key = str(bloc_val)

        if bloc_key not in bloc_stats:
            bloc_stats[bloc_key] = {
                "heures_inscrites": 0.0,
                "session_ids": [],
            }

        bloc_stats[bloc_key]["heures_inscrites"] += float(s.duree_heures or 0.0)
        bloc_stats[bloc_key]["session_ids"].append(s.id)

    # Présences agrégées par bloc
    results: List[GlobalBlocStats] = []
    for bloc_key, data in bloc_stats.items():
        session_ids = data["session_ids"]
        presences: List[Presence] = []
        if session_ids:
            presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

        agg = _aggregate_presence_hours(presences)

        results.append(
            GlobalBlocStats(
                bloc=bloc_key,
                heures_inscrites=float(data["heures_inscrites"]),
                heures_suivies=agg["heures_suivies"],
                heures_excusees_parallele=agg["heures_excusees_parallele"],
                heures_abs_justifiees=agg["heures_abs_justifiees"],
                heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
            )
        )

    return results


@router.post("/reports/global/export/csv", tags=["secretariat"])
async def export_global_report_csv(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en CSV :
      - le résumé GLOBAL
      - le détail par UE
      - le détail par PROFESSEUR
      - le détail par BLOC
    + fenêtre horaire optionnelle.
    """
    global_report = await generate_global_report(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)
    ue_stats = await generate_global_report_by_ue(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)
    bloc_stats = await generate_global_report_by_bloc(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    # En-tête période
    writer.writerow(["=== RAPPORT GLOBAL ==="])
    writer.writerow(["Periode debut", "Periode fin", "heure_min", "heure_max"])
    writer.writerow([
        global_report.periode_debut.isoformat(),
        global_report.periode_fin.isoformat(),
        heure_min.isoformat() if heure_min else "",
        heure_max.isoformat() if heure_max else "",
    ])
    writer.writerow([])

    # Synthèse GLOBAL
    writer.writerow([
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    writer.writerow([
        global_report.heures_inscrites,
        global_report.heures_suivies,
        global_report.heures_excusees_parallele,
        global_report.heures_abs_justifiees,
        global_report.heures_abs_non_justifiees,
    ])

    writer.writerow([])
    writer.writerow([])

    # PAR UE
    writer.writerow(["=== STATISTIQUES PAR UE ==="])
    writer.writerow([
        "ue_code",
        "ue_intitule",
        "bloc",
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    for s in ue_stats:
        writer.writerow([
            s.ue_code,
            s.ue_intitule or "",
            s.bloc or "",
            s.heures_inscrites,
            s.heures_suivies,
            s.heures_excusees_parallele,
            s.heures_abs_justifiees,
            s.heures_abs_non_justifiees,
        ])

    writer.writerow([])
    writer.writerow([])

    # PAR BLOC
    writer.writerow(["=== STATISTIQUES PAR BLOC ==="])
    writer.writerow([
        "bloc",
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    for s in bloc_stats:
        writer.writerow([
            s.bloc,
            s.heures_inscrites,
            s.heures_suivies,
            s.heures_excusees_parallele,
            s.heures_abs_justifiees,
            s.heures_abs_non_justifiees,
        ])

    csv_content = output.getvalue()
    output.close()

    filename = f"rapport_global_{start.date()}_{end.date()}.csv"
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================
# 6. Rapports par étudiant (scope = 'ETUDIANT')
# ============================================================

@router.post("/reports/student/{student_matricule}", response_model=ReportOut, tags=["secretariat"])
async def generate_student_report(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Génère un rapport synthétique pour un étudiant donné sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    # Validation période + existence étudiant
    _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    student = db.get(User, student_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    # UEs suivies
    ue_links = db.query(StudentUE).filter(StudentUE.user_matricule == student_matricule).all()
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        heures_inscrites = 0.0
        agg = {
            "heures_suivies": 0.0,
            "heures_excusees_parallele": 0.0,
            "heures_abs_justifiees": 0.0,
            "heures_abs_non_justifiees": 0.0,
        }
    else:
        sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max, ue_codes=ue_codes)
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in sessions))
        session_ids = [s.id for s in sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(
                    Presence.student_matricule == student_matricule,
                    Presence.session_id.in_(session_ids),
                )
                .all()
            )
        agg = _aggregate_presence_hours(presences)

    report = Report(
        scope="ETUDIANT",
        student_matricule=student_matricule,
        ue_code=None,
        periode_debut=start,
        periode_fin=end,
        heures_inscrites=heures_inscrites,
        heures_suivies=agg["heures_suivies"],
        heures_excusees_parallele=agg["heures_excusees_parallele"],
        heures_abs_justifiees=agg["heures_abs_justifiees"],
        heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
        generated_by=current_sec.matricule,
    )

    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.post(
    "/reports/student/{student_matricule}/by-ue",
    response_model=List[StudentUeStatsForSecretariat],
    tags=["secretariat"],
)
async def generate_student_report_by_ue(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées PAR UE pour un étudiant donné sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    student = db.get(User, student_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    ue_links = db.query(StudentUE).filter(StudentUE.user_matricule == student_matricule).all()
    ue_codes = [l.ue_code for l in ue_links]
    if not ue_codes:
        return []

    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max, ue_codes=ue_codes)

    ue_sessions_map: Dict[str, List[SessionModel]] = {}
    for s in sessions:
        ue_sessions_map.setdefault(s.ue_code, []).append(s)

    results: List[StudentUeStatsForSecretariat] = []

    for ue_code, ue_sessions in ue_sessions_map.items():
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in ue_sessions))
        session_ids = [s.id for s in ue_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(
                    Presence.student_matricule == student_matricule,
                    Presence.session_id.in_(session_ids),
                )
                .all()
            )

        agg = _aggregate_presence_hours(presences)

        ue_obj = db.get(UE, ue_code)
        ue_intitule = ue_obj.nom if ue_obj else None  # IMPORTANT : champ = nom
        bloc = getattr(ue_obj, "bloc", None) if ue_obj else None

        results.append(
            StudentUeStatsForSecretariat(
                student_matricule=student_matricule,
                ue_code=ue_code,
                ue_intitule=ue_intitule,
                bloc=str(bloc) if bloc is not None else None,
                heures_inscrites=heures_inscrites,
                heures_suivies=agg["heures_suivies"],
                heures_excusees_parallele=agg["heures_excusees_parallele"],
                heures_abs_justifiees=agg["heures_abs_justifiees"],
                heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
            )
        )

    return results


@router.post("/reports/student/{student_matricule}/export/csv", tags=["secretariat"])
async def export_student_report_csv(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en CSV le rapport synthétique + le détail par UE
    pour un étudiant donné sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    student_report = await generate_student_report(student_matricule, start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)
    ue_stats = await generate_student_report_by_ue(student_matricule, start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    writer.writerow(["=== RAPPORT ETUDIANT ==="])
    writer.writerow(["Etudiant", student_matricule])
    writer.writerow(["Periode debut", "Periode fin", "heure_min", "heure_max"])
    writer.writerow([
        student_report.periode_debut.isoformat(),
        student_report.periode_fin.isoformat(),
        heure_min.isoformat() if heure_min else "",
        heure_max.isoformat() if heure_max else "",
    ])
    writer.writerow([])

    writer.writerow([
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    writer.writerow([
        student_report.heures_inscrites,
        student_report.heures_suivies,
        student_report.heures_excusees_parallele,
        student_report.heures_abs_justifiees,
        student_report.heures_abs_non_justifiees,
    ])

    writer.writerow([])
    writer.writerow(["=== DETAIL PAR UE ==="])
    writer.writerow([
        "ue_code",
        "ue_intitule",
        "bloc",
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])

    for s in ue_stats:
        writer.writerow([
            s.ue_code,
            s.ue_intitule or "",
            s.bloc or "",
            s.heures_inscrites,
            s.heures_suivies,
            s.heures_excusees_parallele,
            s.heures_abs_justifiees,
            s.heures_abs_non_justifiees,
        ])

    csv_content = output.getvalue()
    output.close()

    filename = f"rapport_etudiant_{student_matricule}_{start.date()}_{end.date()}.csv"
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
