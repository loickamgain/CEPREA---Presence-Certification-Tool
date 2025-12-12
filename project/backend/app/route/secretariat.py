# app/route/secretariat.py
"""
Routes liées au rôle SECRETARIAT dans CEPREA.

Fonctionnalités couvertes :

1. Gestion des UEs (CRUD)
   - Créer, modifier, supprimer des UEs.
   - Inscrire un étudiant à une UE.
   - Associer un professeur à une UE.

2. Gestion du planning
   - Créer des sessions de cours (jour, horaire, salle, professeur, UE).

3. Consultation des présences
   - Vue globale avec filtres (étudiant, UE, période).

4. Rapports globaux (scope = 'GLOBAL')
   - Synthèse globale sur la période.
   - Détails par UE.
   - Détails par professeur.
   - Détails par bloc (UE.bloc).
   - Export CSV de l’ensemble.

5. Rapports par étudiant (scope = 'ETUDIANT')
   - Synthèse par étudiant sur la période.
   - Détails par UE pour un étudiant.
   - Export CSV pour un étudiant (synthèse + détail UE).

Toutes les routes sont protégées par le rôle SECRETARIAT.
"""

from datetime import datetime
from typing import List, Optional

import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.deps import require_secretariat
from app.database.database import get_db
from app.schema.models import (
    User,
    UE,
    StudentUE,
    TeacherUE,
    Session as SessionModel,
    Presence,
    PresenceStatusEnum,
    Report,
    RoleEnum,
)
from app.schema.schema import (
    UECreate,
    UEUpdate,
    UEOut,
    StudentUECreate,
    StudentUEOut,
    TeacherUECreate,
    TeacherUEOut,
    SessionCreate,
    SessionOut,
    PresenceOut,
    ReportOut,
    GlobalUeStats,
    GlobalProfessorStats,
    GlobalBlocStats,
    StudentUeStatsForSecretariat,

)

router = APIRouter()

# ============================================================
# 1. CRUD UEs
# ============================================================

"""Routes pour la gestion des UEs par le secrétariat."""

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
    existing = db.get(UE, payload.code)
    if existing:
        raise HTTPException(status_code=400, detail="UE existe déjà.")

    ue = UE(**payload.dict())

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
    ue = db.get(UE, code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    for field, value in payload.dict(exclude_unset=True).items():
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

    Attention :
      - en production, il faudrait traiter les effets de bord
        sur les sessions, inscriptions, etc.
    """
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

    link = StudentUE(**payload.dict())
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

    Invariants :
      - le professeur doit exister et être de rôle PROFESSEUR
      - l'UE doit exister
      - le lien ne doit pas déjà exister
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

    link = TeacherUE(**payload.dict())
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
      - si un professeur est indiqué, il doit exister et être PROFESSEUR
    """
    ue = db.get(UE, payload.ue_code)
    if not ue:
        raise HTTPException(status_code=404, detail="UE introuvable.")

    if payload.prof_matricule:
        prof = db.get(User, payload.prof_matricule)
        if not prof or prof.role != RoleEnum.PROFESSEUR:
            raise HTTPException(status_code=404, detail="Professeur introuvable ou rôle incorrect.")

    session = SessionModel(**payload.dict())
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


# ============================================================
# 4. Consultation globale des présences
# ============================================================

@router.get("/presences", response_model=List[PresenceOut], tags=["secretariat"])
async def list_presences(
    student_matricule: Optional[str] = None,
    ue_code: Optional[str] = None,
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Consultation globale des présences avec filtres :
      - par étudiant (student_matricule)
      - par UE (ue_code)
      - par période [start, end[ (dates de session)

    Retourne la liste des objets Presence.
    """
    q = db.query(Presence).join(SessionModel, Presence.session_id == SessionModel.id)

    if student_matricule:
        q = q.filter(Presence.student_matricule == student_matricule)
    if ue_code:
        q = q.filter(SessionModel.ue_code == ue_code)
    if start:
        q = q.filter(SessionModel.start_time >= start)
    if end:
        q = q.filter(SessionModel.start_time < end)

    presences = q.all()
    return presences


# ============================================================
# 5. Rapports globaux (scope = 'GLOBAL')
# ============================================================

@router.post("/reports/global", response_model=ReportOut, tags=["secretariat"])
async def generate_global_report(
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Génère un rapport global (scope = 'GLOBAL') pour la période [start, end[.

    Calculs :
      - heures_inscrites : somme des durées de TOUTES les sessions dans l’intervalle
      - heures_suivies : somme des heures_comptees des présences status = PRESENT
      - heures_excusees_parallele : somme status = EXCUSE_PARALLELE
      - heures_abs_justifiees : somme status = ABSENCE_JUSTIFIEE
      - heures_abs_non_justifiees : somme status = ABSENCE_NON_JUSTIFIEE
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    # 1. Sessions dans la période
    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )
    assert isinstance(sessions, list)

    heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in sessions))
    session_ids = [s.id for s in sessions]

    # 2. Présences associées
    presences: List[Presence] = []
    if session_ids:
        presences = (
            db.query(Presence)
            .filter(Presence.session_id.in_(session_ids))
            .all()
        )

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

    report = Report(
        scope="GLOBAL",
        student_matricule=None,
        ue_code=None,
        periode_debut=start,
        periode_fin=end,
        heures_inscrites=heures_inscrites,
        heures_suivies=heures_suivies,
        heures_excusees_parallele=heures_excusees_parallele,
        heures_abs_justifiees=heures_abs_justifiees,
        heures_abs_non_justifiees=heures_abs_non_justifiees,
        generated_by=current_sec.matricule,
    )

    # Invariants importants
    assert report.scope == "GLOBAL"
    assert report.heures_inscrites >= 0.0
    assert report.heures_suivies >= 0.0

    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.post(
    "/reports/global/by-ue",
    response_model=List[GlobalUeStats],
    tags=["secretariat"],
)
async def generate_global_report_by_ue(
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR UE sur la période [start, end[.
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )

    ue_sessions_map = {}  # ue_code -> [sessions]
    for s in sessions:
        ue_sessions_map.setdefault(s.ue_code, []).append(s)

    results: List[GlobalUeStats] = []

    for ue_code, ue_sessions in ue_sessions_map.items():
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in ue_sessions))
        session_ids = [s.id for s in ue_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(Presence.session_id.in_(session_ids))
                .all()
            )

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

        ue_obj = db.get(UE, ue_code)
        ue_intitule = getattr(ue_obj, "intitule", None) if ue_obj else None
        bloc = getattr(ue_obj, "bloc", None) if ue_obj else None

        results.append(
            GlobalUeStats(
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


@router.post(
    "/reports/global/by-professor",
    response_model=List[GlobalProfessorStats],
    tags=["secretariat"],
)
async def generate_global_report_by_professor(
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR PROFESSEUR sur la période [start, end[.
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )

    prof_sessions_map = {}  # prof_matricule -> [sessions]
    for s in sessions:
        prof_mat = s.prof_matricule
        prof_sessions_map.setdefault(prof_mat, []).append(s)

    results: List[GlobalProfessorStats] = []

    for prof_mat, prof_sessions in prof_sessions_map.items():
        heures_inscrites = float(sum(float(s.duree_heures or 0.0) for s in prof_sessions))
        session_ids = [s.id for s in prof_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = (
                db.query(Presence)
                .filter(Presence.session_id.in_(session_ids))
                .all()
            )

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

        prof = db.get(User, prof_mat)
        prof_nom = getattr(prof, "nom", None) if prof else None
        prof_prenom = getattr(prof, "prenom", None) if prof else None

        results.append(
            GlobalProfessorStats(
                prof_matricule=prof_mat,
                prof_nom=prof_nom,
                prof_prenom=prof_prenom,
                heures_inscrites=heures_inscrites,
                heures_suivies=heures_suivies,
                heures_excusees_parallele=heures_excusees_parallele,
                heures_abs_justifiees=heures_abs_justifiees,
                heures_abs_non_justifiees=heures_abs_non_justifiees,
            )
        )

    return results


@router.post(
    "/reports/global/by-bloc",
    response_model=List[GlobalBlocStats],
    tags=["secretariat"],
)
async def generate_global_report_by_bloc(
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR BLOC (UE.bloc) sur la période [start, end[.
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )

    ue_cache = {}   # ue_code -> UE
    bloc_stats = {} # bloc -> dict de cumuls

    for s in sessions:
        ue_code = s.ue_code
        if ue_code not in ue_cache:
            ue_cache[ue_code] = db.get(UE, ue_code)
        ue_obj = ue_cache[ue_code]
        bloc_val = getattr(ue_obj, "bloc", "INCONNU") if ue_obj else "INCONNU"

        if bloc_val not in bloc_stats:
            bloc_stats[bloc_val] = {
                "heures_inscrites": 0.0,
                "heures_suivies": 0.0,
                "heures_excusees_parallele": 0.0,
                "heures_abs_justifiees": 0.0,
                "heures_abs_non_justifiees": 0.0,
                "session_ids": [],
            }

        bloc_stats[bloc_val]["heures_inscrites"] += float(s.duree_heures or 0.0)
        bloc_stats[bloc_val]["session_ids"].append(s.id)

    # Présences par bloc
    for bloc_val, data in bloc_stats.items():
        session_ids = data["session_ids"]
        if not session_ids:
            continue

        presences = (
            db.query(Presence)
            .filter(Presence.session_id.in_(session_ids))
            .all()
        )

        for p in presences:
            h = float(p.heures_comptees or 0.0)
            if p.status == PresenceStatusEnum.PRESENT:
                data["heures_suivies"] += h
            elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
                data["heures_excusees_parallele"] += h
            elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                data["heures_abs_justifiees"] += h
            elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
                data["heures_abs_non_justifiees"] += h

    results: List[GlobalBlocStats] = []

    for bloc_val, data in bloc_stats.items():
        results.append(
            GlobalBlocStats(
                bloc=str(bloc_val),
                heures_inscrites=data["heures_inscrites"],
                heures_suivies=data["heures_suivies"],
                heures_excusees_parallele=data["heures_excusees_parallele"],
                heures_abs_justifiees=data["heures_abs_justifiees"],
                heures_abs_non_justifiees=data["heures_abs_non_justifiees"],
            )
        )

    return results


@router.post(
    "/reports/global/export/csv",
    tags=["secretariat"],
)
async def export_global_report_csv(
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en CSV :
      - le résumé GLOBAL
      - le détail par UE
      - le détail par PROFESSEUR
      - le détail par BLOC
    """
    global_report = await generate_global_report(start, end, current_sec, db)
    ue_stats = await generate_global_report_by_ue(start, end, current_sec, db)
    prof_stats = await generate_global_report_by_professor(start, end, current_sec, db)
    bloc_stats = await generate_global_report_by_bloc(start, end, current_sec, db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    # GLOBAL
    writer.writerow(["=== RAPPORT GLOBAL ==="])
    writer.writerow(["Periode debut", "Periode fin"])
    writer.writerow([global_report.periode_debut.isoformat(), global_report.periode_fin.isoformat()])
    writer.writerow([])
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

    # PAR PROF
    writer.writerow(["=== STATISTIQUES PAR PROFESSEUR ==="])
    writer.writerow([
        "prof_matricule",
        "prof_nom",
        "prof_prenom",
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    for s in prof_stats:
        writer.writerow([
            s.prof_matricule,
            s.prof_nom or "",
            s.prof_prenom or "",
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

@router.post(
    "/reports/student/{student_matricule}",
    response_model=ReportOut,
    tags=["secretariat"],
)
async def generate_student_report(
    student_matricule: str,
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Génère un rapport synthétique pour un étudiant donné sur la période [start, end[.
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    student = db.get(User, student_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    # UEs suivies
    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == student_matricule)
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
                SessionModel.start_time >= start,
                SessionModel.start_time < end,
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
                    Presence.student_matricule == student_matricule,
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
        student_matricule=student_matricule,
        ue_code=None,
        periode_debut=start,
        periode_fin=end,
        heures_inscrites=heures_inscrites,
        heures_suivies=heures_suivies,
        heures_excusees_parallele=heures_excusees_parallele,
        heures_abs_justifiees=heures_abs_justifiees,
        heures_abs_non_justifiees=heures_abs_non_justifiees,
        generated_by=current_sec.matricule,
    )

    assert report.scope == "ETUDIANT"
    assert report.student_matricule == student_matricule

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
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées PAR UE pour un étudiant donné sur la période [start, end[.
    """
    assert start < end, "La période fournie est invalide : start doit être < end."

    student = db.get(User, student_matricule)
    if not student or student.role != RoleEnum.ETUDIANT:
        raise HTTPException(status_code=404, detail="Étudiant introuvable ou rôle incorrect.")

    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == student_matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        return []

    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.ue_code.in_(ue_codes),
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )

    ue_sessions_map = {}  # ue_code -> [sessions]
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

        ue_obj = db.get(UE, ue_code)
        ue_intitule = getattr(ue_obj, "intitule", None) if ue_obj else None
        bloc = getattr(ue_obj, "bloc", None) if ue_obj else None

        results.append(
            StudentUeStatsForSecretariat(
                student_matricule=student_matricule,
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


@router.post(
    "/reports/student/{student_matricule}/export/csv",
    tags=["secretariat"],
)
async def export_student_report_csv(
    student_matricule: str,
    start: datetime,
    end: datetime,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en CSV le rapport synthétique + le détail par UE
    pour un étudiant donné sur la période [start, end[.
    """
    global_report = await generate_student_report(student_matricule, start, end, current_sec, db)
    ue_stats = await generate_student_report_by_ue(student_matricule, start, end, current_sec, db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    writer.writerow(["=== RAPPORT ETUDIANT ==="])
    writer.writerow(["Etudiant", student_matricule])
    writer.writerow(["Periode debut", "Periode fin"])
    writer.writerow([global_report.periode_debut.isoformat(), global_report.periode_fin.isoformat()])
    writer.writerow([])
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