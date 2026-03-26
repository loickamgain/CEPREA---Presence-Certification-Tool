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
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional, Set, Tuple, TypedDict

# ============================================================
# Third-party libraries
# ============================================================
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import and_, or_, func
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
    Message,
    Presence,
    PresenceStatusEnum,
    Report,
    RoleEnum,
    Session as SessionModel,
    SessionTypeEnum,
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
    GlobalBlocStats,
    GlobalProfessorStats,
    GlobalUeStats,
    PresenceOut,
    ReportOut,
    SessionCreate,
    SessionOut,
    SessionUpdate,
    StudentBlocStatsForSecretariat,
    StudentProfessorStatsForSecretariat,
    StudentUECreate,
    StudentUEOut,
    StudentUeStatsForSecretariat,
    TeacherUECreate,
    TeacherUEOut,
    UECreate,
    UEOut,
    UEUpdate,
    UserMini,
)


router = APIRouter()

ZERO_HOURS = Decimal("0.00")


def _to_decimal_hours(value: Decimal | float | int) -> Decimal:
    if isinstance(value, Decimal):
        dec_value = value
    else:
        dec_value = Decimal(str(value))
    return dec_value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _sum_session_hours(sessions: List[SessionModel]) -> Decimal:
    return sum(
        (_to_decimal_hours(_session_duration_hours(session)) for session in sessions),
        ZERO_HOURS,
    )


class _BlocStatsBucket(TypedDict):
    heures_inscrites: Decimal
    session_ids: List[str]

# ============================================================
# ASSETS (helpers utilitaires internes)
# ============================================================

def _assert_valid_period(start: datetime, end: datetime) -> Tuple[datetime, datetime]:
    """
    Valide la période [start, end[ et renvoie (start, end).
    """
    if start is None or end is None:
        raise HTTPException(status_code=400, detail="start et end sont requis.")
    if start >= end:
        raise HTTPException(status_code=400, detail="Période invalide : start doit être strictement < end.")

    return start, end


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
    start: datetime,
    end: datetime,
    heure_min: Optional[time],
    heure_max: Optional[time],
):
    """
    Applique :
      1) filtre période sur SessionModel.jour + start_time (DATETIME)
      2) filtre optionnel sur les heures (TIME)

    Convention choisie pour la fenêtre horaire (recommandée) :
    - Si heure_min et heure_max sont fournis, on garde les sessions qui CHEVAUCHENT la fenêtre :
        session.end_time > heure_min AND session.start_time < heure_max
      (ex: fenêtre 18-20, cours 19-21 -> inclus)

    - Si seulement heure_min : on garde les sessions dont end_time > heure_min
    - Si seulement heure_max : on garde les sessions dont start_time < heure_max
    """
    start_date, start_t = start.date(), start.time()
    end_date, end_t = end.date(), end.time()

    # Période par datetime (jour + start_time)
    q = q.filter(
        or_(
            SessionModel.jour > start_date,
            and_(SessionModel.jour == start_date, SessionModel.start_time >= start_t),
        )
    ).filter(
        or_(
            SessionModel.jour < end_date,
            and_(SessionModel.jour == end_date, SessionModel.start_time < end_t),
        )
    )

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
    Récupère les sessions dans la période (datetime) + fenêtre horaire optionnelle.
    Permet aussi de restreindre à une liste d'UE (utile pour rapport étudiant).
    """
    start_dt, end_dt = _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    q = db.query(SessionModel)

    if ue_codes:
        q = q.filter(SessionModel.ue_code.in_(ue_codes))

    q = _apply_period_and_time_window(q, start_dt, end_dt, heure_min, heure_max)
    return q.all()


def _aggregate_presence_hours(presences: List[Presence]) -> Dict[str, Decimal]:
    """
    Agrège les heures comptées en fonction du statut.
    """
    heures_suivies = ZERO_HOURS
    heures_excusees_parallele = ZERO_HOURS
    heures_abs_justifiees = ZERO_HOURS
    heures_abs_non_justifiees = ZERO_HOURS

    for p in presences:
        h = p.heures_comptees or ZERO_HOURS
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


def _build_type_breakdown(
    sessions: List[SessionModel],
    presences: List[Presence],
) -> Dict[str, Dict[str, float]]:
    """
    Construit un breakdown par type de session (CM/TP).
    """
    ids_by_type: Dict[str, List[str]] = {"CM": [], "TP": []}
    sessions_by_type: Dict[str, List[SessionModel]] = {"CM": [], "TP": []}

    for s in sessions:
        t = s.session_type.value if isinstance(s.session_type, SessionTypeEnum) else str(s.session_type)
        if t not in ids_by_type:
            continue
        ids_by_type[t].append(s.id)
        sessions_by_type[t].append(s)

    presences_by_type: Dict[str, List[Presence]] = {"CM": [], "TP": []}
    if presences:
        ids_cm = set(ids_by_type["CM"])
        ids_tp = set(ids_by_type["TP"])
        for p in presences:
            if p.session_id in ids_cm:
                presences_by_type["CM"].append(p)
            elif p.session_id in ids_tp:
                presences_by_type["TP"].append(p)

    breakdown: Dict[str, Dict[str, float]] = {}
    for t in ("CM", "TP"):
        heures_inscrites = float(_sum_session_hours(sessions_by_type[t]))
        agg = _aggregate_presence_hours(presences_by_type[t])
        breakdown[t] = {
            "heures_inscrites": heures_inscrites,
            "heures_suivies": float(agg["heures_suivies"]),
            "heures_excusees_parallele": float(agg["heures_excusees_parallele"]),
            "heures_abs_justifiees": float(agg["heures_abs_justifiees"]),
            "heures_abs_non_justifiees": float(agg["heures_abs_non_justifiees"]),
        }
    return breakdown


def _compute_global_report_data(
    db: Session,
    start: datetime,
    end: datetime,
    heure_min: Optional[time],
    heure_max: Optional[time],
):
    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max)
    heures_inscrites = _sum_session_hours(sessions)
    session_ids = [s.id for s in sessions]

    presences: List[Presence] = []
    if session_ids:
        presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

    agg = _aggregate_presence_hours(presences)
    breakdown = _build_type_breakdown(sessions, presences)
    return sessions, heures_inscrites, agg, breakdown


def _compute_student_report_data(
    db: Session,
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time],
    heure_max: Optional[time],
):
    ue_links = db.query(StudentUE).filter(StudentUE.user_matricule == student_matricule).all()
    ue_codes = [l.ue_code for l in ue_links]
    if not ue_codes:
        agg = {
            "heures_suivies": ZERO_HOURS,
            "heures_excusees_parallele": ZERO_HOURS,
            "heures_abs_justifiees": ZERO_HOURS,
            "heures_abs_non_justifiees": ZERO_HOURS,
        }
        return [], ZERO_HOURS, agg, {"CM": None, "TP": None}

    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max, ue_codes=ue_codes)
    heures_inscrites = _sum_session_hours(sessions)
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
    breakdown = _build_type_breakdown(sessions, presences)
    return sessions, heures_inscrites, agg, breakdown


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


def _teacher_count_by_ue(db: Session, ue_codes: List[str]) -> Dict[str, int]:
    """
    Retourne le nombre de professeurs par UE.
    """
    if not ue_codes:
        return {}
    rows = (
        db.query(TeacherUE.ue_code, func.count(TeacherUE.user_matricule))
        .filter(TeacherUE.ue_code.in_(ue_codes))
        .group_by(TeacherUE.ue_code)
        .all()
    )
    return {code: int(count) for code, count in rows}


def _format_message_date(dt: datetime) -> str:
    assert isinstance(dt, datetime)
    return dt.date().isoformat()


def _build_ue_label(ue_code: str, ue_nom: Optional[str]) -> str:
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"
    return f"{ue_code} — {ue_nom}" if ue_nom else ue_code


def _pdf_safe_text(value: str) -> str:
    """
    Nettoie un texte pour insertion dans un flux PDF minimal.
    """
    assert isinstance(value, str)
    ascii_text = value.encode("ascii", "ignore").decode("ascii")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_simple_text_pdf(*, title: str, lines: List[str]) -> bytes:
    """
    Construit un PDF simple (1 page) avec du texte.
    Sans dépendance externe, suffisant pour les exports synthétiques.
    """
    assert isinstance(title, str)
    assert isinstance(lines, list)

    max_render_lines = 48
    rendered_lines = [title] + [str(line) for line in lines]
    if len(rendered_lines) > max_render_lines:
        overflow = len(rendered_lines) - max_render_lines
        rendered_lines = rendered_lines[: max_render_lines - 1] + [
            f"... truncated ({overflow} lines not shown)"
        ]

    y = 800
    line_step = 15
    ops = ["BT", "/F1 11 Tf"]
    for line in rendered_lines:
        safe = _pdf_safe_text(line)
        ops.append(f"1 0 0 1 40 {y} Tm ({safe}) Tj")
        y -= line_step
    ops.append("ET")
    content_stream = "\n".join(ops).encode("ascii", "ignore")

    objects: List[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(content_stream)} >>\nstream\n".encode("ascii")
            + content_stream
            + b"\nendstream\nendobj\n"
        ),
    ]

    out = bytearray()
    out.extend(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)

    xref_start = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    out.extend(
        (
            "trailer\n"
            f"<< /Size {len(offsets)} /Root 1 0 R >>\n"
            "startxref\n"
            f"{xref_start}\n"
            "%%EOF\n"
        ).encode("ascii")
    )
    return bytes(out)


def _pdf_file_response(*, filename: str, title: str, lines: List[str]) -> Response:
    pdf_bytes = _build_simple_text_pdf(title=title, lines=lines)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _notify_secretariat_student_ue_assign(
    db: Session,
    student: User,
    ue_code: str,
    ue_nom: Optional[str],
    actor_matricule: Optional[str],
    source: str,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(student, User)
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"
    assert isinstance(source, str) and source.strip(), "source invalide"
    secretaires = db.query(User).filter(User.role == RoleEnum.SECRETARIAT).all()
    if not secretaires:
        return
    now_label = _format_message_date(utcnow())
    ue_label = _build_ue_label(ue_code, ue_nom)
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
                "actor_matricule": actor_matricule,
                "date": now_label,
            },
            created_at=utcnow(),
        )
        db.add(msg)


def _notify_secretariat_professor_ue_assign(
    db: Session,
    professor: User,
    ue_code: str,
    ue_nom: Optional[str],
    actor_matricule: Optional[str],
    source: str,
) -> None:
    assert isinstance(db, Session)
    assert isinstance(professor, User)
    assert isinstance(ue_code, str) and ue_code.strip(), "ue_code invalide"
    assert isinstance(source, str) and source.strip(), "source invalide"
    secretaires = db.query(User).filter(User.role == RoleEnum.SECRETARIAT).all()
    if not secretaires:
        return
    now_label = _format_message_date(utcnow())
    ue_label = _build_ue_label(ue_code, ue_nom)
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
                "actor_matricule": actor_matricule,
                "date": now_label,
            },
            created_at=utcnow(),
        )
        db.add(msg)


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

@router.get("/ues/search", response_model=List[UEOut], tags=["secretariat"])
async def search_ues(
    search: Optional[str] = None,
    limit: int = 20,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Recherche d'UE par code ou intitulé.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    safe_limit = max(1, min(limit, 50))
    q = db.query(UE)

    token = (search or "").strip().lower()
    if token:
        pattern = f"%{token}%"
        q = q.filter(
            or_(
                func.lower(UE.code).like(pattern),
                func.lower(UE.nom).like(pattern),
            )
        )

    return q.order_by(UE.code.asc()).limit(safe_limit).all()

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

@router.get("/users/search", response_model=List[UserMini], tags=["secretariat"])
async def search_users_by_role(
    role: RoleEnum,
    search: Optional[str] = None,
    limit: int = 20,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Recherche d'utilisateurs affectables par rôle.
    Rôles autorisés: ETUDIANT, PROFESSEUR.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    if role not in (RoleEnum.ETUDIANT, RoleEnum.PROFESSEUR):
        raise HTTPException(status_code=400, detail="Le rôle doit être ETUDIANT ou PROFESSEUR.")

    safe_limit = max(1, min(limit, 50))
    q = db.query(User).filter(User.role == role)

    token = (search or "").strip().lower()
    if token:
        pattern = f"%{token}%"
        q = q.filter(
            or_(
                func.lower(User.matricule).like(pattern),
                func.lower(User.nom).like(pattern),
                func.lower(User.prenom).like(pattern),
            )
        )

    return q.order_by(User.nom.asc(), User.prenom.asc(), User.matricule.asc()).limit(safe_limit).all()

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
    _notify_secretariat_student_ue_assign(
        db=db,
        student=student,
        ue_code=payload.ue_code,
        ue_nom=ue.nom,
        actor_matricule=current_sec.matricule,
        source="secretariat",
    )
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
    _notify_secretariat_professor_ue_assign(
        db=db,
        professor=prof,
        ue_code=payload.ue_code,
        ue_nom=ue.nom,
        actor_matricule=current_sec.matricule,
        source="secretariat",
    )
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

    start_dt, end_dt = _assert_valid_period(start, end)
    _assert_valid_time_window(heure_min, heure_max)

    q = db.query(SessionModel)
    if ue_code:
        q = q.filter(SessionModel.ue_code == ue_code)

    q = _apply_period_and_time_window(q, start_dt, end_dt, heure_min, heure_max)
    return q.order_by(SessionModel.jour.asc(), SessionModel.start_time.asc()).all()


@router.get("/sessions/count", tags=["secretariat"])
async def count_sessions(
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Retourne le nombre total de sessions (toutes périodes).
    """
    assert current_sec.role == RoleEnum.SECRETARIAT
    count = int(db.query(func.count(SessionModel.id)).scalar() or 0)
    return {"count": count}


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
        start_dt, end_dt = _assert_valid_period(start, end)
        _assert_valid_time_window(heure_min, heure_max)
        q = _apply_period_and_time_window(q, start_dt, end_dt, heure_min, heure_max)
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
    _, heures_inscrites, agg, breakdown = _compute_global_report_data(
        db,
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
    )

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
        par_type_cm=breakdown.get("CM"),
        par_type_tp=breakdown.get("TP"),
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
        heures_inscrites = _sum_session_hours(ue_sessions)
        session_ids = [s.id for s in ue_sessions]

        presences: List[Presence] = []
        if session_ids:
            presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

        agg = _aggregate_presence_hours(presences)
        breakdown = _build_type_breakdown(sessions, presences)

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
    bloc_stats: Dict[str, _BlocStatsBucket] = {}

    for s in sessions:
        ue_code = s.ue_code
        if ue_code not in ue_cache:
            ue_cache[ue_code] = db.get(UE, ue_code)

        ue_obj = ue_cache[ue_code]
        bloc_val = ue_obj.bloc if ue_obj and ue_obj.bloc is not None else "INCONNU"
        bloc_key = str(bloc_val)

        if bloc_key not in bloc_stats:
            bloc_stats[bloc_key] = {
                "heures_inscrites": ZERO_HOURS,
                "session_ids": [],
            }

        bloc_stats[bloc_key]["heures_inscrites"] += _to_decimal_hours(_session_duration_hours(s))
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
                heures_inscrites=data["heures_inscrites"],
                heures_suivies=agg["heures_suivies"],
                heures_excusees_parallele=agg["heures_excusees_parallele"],
                heures_abs_justifiees=agg["heures_abs_justifiees"],
                heures_abs_non_justifiees=agg["heures_abs_non_justifiees"],
            )
        )

    return results


@router.post("/reports/global/by-professor", response_model=List[GlobalProfessorStats], tags=["secretariat"])
async def generate_global_report_by_professor(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques globales agrégées PAR PROFESSEUR sur la période [start, end[.
    + fenêtre horaire optionnelle.
    """
    sessions = _sessions_in_scope(db, start, end, heure_min=heure_min, heure_max=heure_max)
    if not sessions:
        return []

    sessions_by_ue: Dict[str, List[SessionModel]] = {}
    for s in sessions:
        sessions_by_ue.setdefault(s.ue_code, []).append(s)

    ue_codes = list(sessions_by_ue.keys())
    if not ue_codes:
        return []

    teacher_counts = _teacher_count_by_ue(db, ue_codes)

    teacher_links = (
        db.query(TeacherUE)
        .filter(TeacherUE.ue_code.in_(ue_codes))
        .all()
    )
    if not teacher_links:
        return []

    ue_by_prof: Dict[str, Set[str]] = {}
    for link in teacher_links:
        ue_by_prof.setdefault(link.user_matricule, set()).add(link.ue_code)

    prof_users = (
        db.query(User)
        .filter(User.matricule.in_(ue_by_prof.keys()))
        .all()
    )
    prof_by_id = {u.matricule: u for u in prof_users}

    session_ids = [s.id for s in sessions]
    presences: List[Presence] = []
    if session_ids:
        presences = db.query(Presence).filter(Presence.session_id.in_(session_ids)).all()

    presence_hours_by_session: Dict[str, Dict[str, Decimal]] = {}
    for p in presences:
        entry = presence_hours_by_session.setdefault(
            p.session_id,
            {
                "heures_suivies": ZERO_HOURS,
                "heures_excusees_parallele": ZERO_HOURS,
                "heures_abs_justifiees": ZERO_HOURS,
                "heures_abs_non_justifiees": ZERO_HOURS,
            },
        )
        h = p.heures_comptees or ZERO_HOURS
        if p.status == PresenceStatusEnum.PRESENT:
            entry["heures_suivies"] += h
        elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
            entry["heures_excusees_parallele"] += h
        elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
            entry["heures_abs_justifiees"] += h
        elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
            entry["heures_abs_non_justifiees"] += h

    results: List[GlobalProfessorStats] = []
    for prof_matricule, prof_ue_codes in ue_by_prof.items():
        heures_inscrites = ZERO_HOURS
        heures_suivies = ZERO_HOURS
        heures_excusees_parallele = ZERO_HOURS
        heures_abs_justifiees = ZERO_HOURS
        heures_abs_non_justifiees = ZERO_HOURS

        for ue_code in prof_ue_codes:
            count = teacher_counts.get(ue_code, 0)
            if count <= 0:
                continue
            weight = Decimal("1") / Decimal(count)
            for s in sessions_by_ue.get(ue_code, []):
                heures_inscrites += _to_decimal_hours(_session_duration_hours(s)) * weight
                agg = presence_hours_by_session.get(
                    s.id,
                    {
                        "heures_suivies": ZERO_HOURS,
                        "heures_excusees_parallele": ZERO_HOURS,
                        "heures_abs_justifiees": ZERO_HOURS,
                        "heures_abs_non_justifiees": ZERO_HOURS,
                    },
                )
                heures_suivies += agg["heures_suivies"] * weight
                heures_excusees_parallele += agg["heures_excusees_parallele"] * weight
                heures_abs_justifiees += agg["heures_abs_justifiees"] * weight
                heures_abs_non_justifiees += agg["heures_abs_non_justifiees"] * weight

        if heures_inscrites == ZERO_HOURS and heures_suivies == ZERO_HOURS and heures_excusees_parallele == ZERO_HOURS and heures_abs_justifiees == ZERO_HOURS and heures_abs_non_justifiees == ZERO_HOURS:
            continue

        prof = prof_by_id.get(prof_matricule)

        results.append(
            GlobalProfessorStats(
                prof_matricule=prof_matricule,
                prof_nom=prof.nom if prof else None,
                prof_prenom=prof.prenom if prof else None,
                heures_inscrites=_to_decimal_hours(heures_inscrites),
                heures_suivies=_to_decimal_hours(heures_suivies),
                heures_excusees_parallele=_to_decimal_hours(heures_excusees_parallele),
                heures_abs_justifiees=_to_decimal_hours(heures_abs_justifiees),
                heures_abs_non_justifiees=_to_decimal_hours(heures_abs_non_justifiees),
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
    _, heures_inscrites, agg, _ = _compute_global_report_data(db, start, end, heure_min=heure_min, heure_max=heure_max)
    ue_stats = await generate_global_report_by_ue(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)
    prof_stats = await generate_global_report_by_professor(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)
    bloc_stats = await generate_global_report_by_bloc(start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    # En-tête période
    writer.writerow(["=== RAPPORT GLOBAL ==="])
    writer.writerow(["Periode debut", "Periode fin", "heure_min", "heure_max"])
    writer.writerow([
        start.isoformat(),
        end.isoformat(),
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
        heures_inscrites,
        agg["heures_suivies"],
        agg["heures_excusees_parallele"],
        agg["heures_abs_justifiees"],
        agg["heures_abs_non_justifiees"],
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

    # PAR PROFESSEUR
    writer.writerow(["=== STATISTIQUES PAR PROFESSEUR ==="])
    writer.writerow([
        "prof_matricule",
        "prof_prenom",
        "prof_nom",
        "heures_inscrites",
        "heures_suivies",
        "heures_excusees_parallele",
        "heures_abs_justifiees",
        "heures_abs_non_justifiees",
    ])
    for s in prof_stats:
        writer.writerow([
            s.prof_matricule,
            s.prof_prenom or "",
            s.prof_nom or "",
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


@router.post("/reports/global/export/pdf", tags=["secretariat"])
async def export_global_report_pdf(
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en PDF texte:
      - synthèse globale
      - stats par UE / professeur / bloc
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    _, heures_inscrites, agg, _ = _compute_global_report_data(
        db,
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
    )
    ue_stats = await generate_global_report_by_ue(
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
        current_sec=current_sec,
        db=db,
    )
    prof_stats = await generate_global_report_by_professor(
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
        current_sec=current_sec,
        db=db,
    )
    bloc_stats = await generate_global_report_by_bloc(
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
        current_sec=current_sec,
        db=db,
    )

    lines: List[str] = [
        f"Period start: {start.isoformat()}",
        f"Period end: {end.isoformat()}",
        f"Time min: {heure_min.isoformat() if heure_min else '-'}",
        f"Time max: {heure_max.isoformat() if heure_max else '-'}",
        "",
        "Global summary",
        f"Planned hours: {heures_inscrites:.2f}",
        f"Attended hours: {float(agg['heures_suivies']):.2f}",
        f"Parallel excuse hours: {float(agg['heures_excusees_parallele']):.2f}",
        f"Absence justified hours: {float(agg['heures_abs_justifiees']):.2f}",
        f"Absence non justified hours: {float(agg['heures_abs_non_justifiees']):.2f}",
        "",
        "By UE",
    ]

    for row in ue_stats:
        lines.append(
            (
                f"{row.ue_code} | planned={float(row.heures_inscrites):.2f} | "
                f"attended={float(row.heures_suivies):.2f} | "
                f"abs_non_just={float(row.heures_abs_non_justifiees):.2f}"
            )
        )

    lines.append("")
    lines.append("By professor")
    for row in prof_stats:
        lines.append(
            (
                f"{row.prof_matricule} | planned={float(row.heures_inscrites):.2f} | "
                f"attended={float(row.heures_suivies):.2f} | "
                f"abs_non_just={float(row.heures_abs_non_justifiees):.2f}"
            )
        )

    lines.append("")
    lines.append("By bloc")
    for row in bloc_stats:
        lines.append(
            (
                f"bloc={row.bloc} | planned={float(row.heures_inscrites):.2f} | "
                f"attended={float(row.heures_suivies):.2f} | "
                f"abs_non_just={float(row.heures_abs_non_justifiees):.2f}"
            )
        )

    filename = f"rapport_global_{start.date()}_{end.date()}.pdf"
    return _pdf_file_response(filename=filename, title="GLOBAL REPORT", lines=lines)


@router.get("/reports/history", response_model=List[ReportOut], tags=["secretariat"])
async def list_reports_history(
    scope: Optional[str] = None,
    student_matricule: Optional[str] = None,
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    limit: int = 50,
    offset: int = 0,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Historique des rapports générés (filtrable).
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    q = db.query(Report).order_by(Report.date_generation.desc())

    if scope:
        q = q.filter(Report.scope == scope)
    if student_matricule:
        q = q.filter(Report.student_matricule == student_matricule)

    if start and end:
        q = q.filter(Report.periode_debut >= start, Report.periode_fin <= end)
    elif start or end:
        raise HTTPException(status_code=400, detail="Fournis start ET end ensemble (période).")

    return q.offset(offset).limit(limit).all()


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

    _, heures_inscrites, agg, breakdown = _compute_student_report_data(
        db,
        student_matricule=student_matricule,
        start=start,
        end=end,
        heure_min=heure_min,
        heure_max=heure_max,
    )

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
        par_type_cm=breakdown.get("CM"),
        par_type_tp=breakdown.get("TP"),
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
        heures_inscrites = _sum_session_hours(ue_sessions)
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


@router.post(
    "/reports/student/{student_matricule}/by-professor",
    response_model=List[StudentProfessorStatsForSecretariat],
    tags=["secretariat"],
)
async def generate_student_report_by_professor(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées PAR PROFESSEUR pour un étudiant donné sur la période [start, end[.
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
    if not sessions:
        return []

    sessions_by_ue: Dict[str, List[SessionModel]] = {}
    for s in sessions:
        sessions_by_ue.setdefault(s.ue_code, []).append(s)

    ue_codes_in_scope = list(sessions_by_ue.keys())
    teacher_counts = _teacher_count_by_ue(db, ue_codes_in_scope)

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

    presence_hours_by_session: Dict[str, Dict[str, Decimal]] = {}
    for p in presences:
        entry = presence_hours_by_session.setdefault(
            p.session_id,
            {
                "heures_suivies": ZERO_HOURS,
                "heures_excusees_parallele": ZERO_HOURS,
                "heures_abs_justifiees": ZERO_HOURS,
                "heures_abs_non_justifiees": ZERO_HOURS,
            },
        )
        h = p.heures_comptees or ZERO_HOURS
        if p.status == PresenceStatusEnum.PRESENT:
            entry["heures_suivies"] += h
        elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
            entry["heures_excusees_parallele"] += h
        elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
            entry["heures_abs_justifiees"] += h
        elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
            entry["heures_abs_non_justifiees"] += h

    teacher_links = (
        db.query(TeacherUE)
        .filter(TeacherUE.ue_code.in_(ue_codes_in_scope))
        .all()
    )
    if not teacher_links:
        return []

    ue_by_prof: Dict[str, Set[str]] = {}
    for link in teacher_links:
        ue_by_prof.setdefault(link.user_matricule, set()).add(link.ue_code)

    prof_users = (
        db.query(User)
        .filter(User.matricule.in_(ue_by_prof.keys()))
        .all()
    )
    prof_by_id = {u.matricule: u for u in prof_users}

    results: List[StudentProfessorStatsForSecretariat] = []
    for prof_matricule, prof_ue_codes in ue_by_prof.items():
        heures_inscrites = ZERO_HOURS
        heures_suivies = ZERO_HOURS
        heures_excusees_parallele = ZERO_HOURS
        heures_abs_justifiees = ZERO_HOURS
        heures_abs_non_justifiees = ZERO_HOURS

        for ue_code in prof_ue_codes:
            count = teacher_counts.get(ue_code, 0)
            if count <= 0:
                continue
            weight = Decimal("1") / Decimal(count)
            for s in sessions_by_ue.get(ue_code, []):
                heures_inscrites += _to_decimal_hours(_session_duration_hours(s)) * weight
                agg = presence_hours_by_session.get(
                    s.id,
                    {
                        "heures_suivies": ZERO_HOURS,
                        "heures_excusees_parallele": ZERO_HOURS,
                        "heures_abs_justifiees": ZERO_HOURS,
                        "heures_abs_non_justifiees": ZERO_HOURS,
                    },
                )
                heures_suivies += agg["heures_suivies"] * weight
                heures_excusees_parallele += agg["heures_excusees_parallele"] * weight
                heures_abs_justifiees += agg["heures_abs_justifiees"] * weight
                heures_abs_non_justifiees += agg["heures_abs_non_justifiees"] * weight

        if heures_inscrites == ZERO_HOURS and heures_suivies == ZERO_HOURS and heures_excusees_parallele == ZERO_HOURS and heures_abs_justifiees == ZERO_HOURS and heures_abs_non_justifiees == ZERO_HOURS:
            continue

        prof = prof_by_id.get(prof_matricule)

        results.append(
            StudentProfessorStatsForSecretariat(
                student_matricule=student_matricule,
                prof_matricule=prof_matricule,
                prof_nom=prof.nom if prof else None,
                prof_prenom=prof.prenom if prof else None,
                heures_inscrites=_to_decimal_hours(heures_inscrites),
                heures_suivies=_to_decimal_hours(heures_suivies),
                heures_excusees_parallele=_to_decimal_hours(heures_excusees_parallele),
                heures_abs_justifiees=_to_decimal_hours(heures_abs_justifiees),
                heures_abs_non_justifiees=_to_decimal_hours(heures_abs_non_justifiees),
            )
        )

    return results


@router.post(
    "/reports/student/{student_matricule}/by-bloc",
    response_model=List[StudentBlocStatsForSecretariat],
    tags=["secretariat"],
)
async def generate_student_report_by_bloc(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées PAR BLOC pour un étudiant donné sur la période [start, end[.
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
    if not sessions:
        return []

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

    presences_by_session: Dict[str, List[Presence]] = {}
    for p in presences:
        presences_by_session.setdefault(p.session_id, []).append(p)

    ue_cache: Dict[str, Optional[UE]] = {}
    bloc_stats: Dict[str, _BlocStatsBucket] = {}

    for s in sessions:
        ue_code = s.ue_code
        if ue_code not in ue_cache:
            ue_cache[ue_code] = db.get(UE, ue_code)

        ue_obj = ue_cache[ue_code]
        bloc_val = ue_obj.bloc if ue_obj and ue_obj.bloc is not None else "INCONNU"
        bloc_key = str(bloc_val)

        if bloc_key not in bloc_stats:
            bloc_stats[bloc_key] = {
                "heures_inscrites": ZERO_HOURS,
                "session_ids": [],
            }

        bloc_stats[bloc_key]["heures_inscrites"] += _to_decimal_hours(_session_duration_hours(s))
        bloc_stats[bloc_key]["session_ids"].append(s.id)

    results: List[StudentBlocStatsForSecretariat] = []
    for bloc_key, data in bloc_stats.items():
        bloc_session_ids = data["session_ids"]
        bloc_presences: List[Presence] = []
        for session_id in bloc_session_ids:
            bloc_presences.extend(presences_by_session.get(session_id, []))

        agg = _aggregate_presence_hours(bloc_presences)

        results.append(
            StudentBlocStatsForSecretariat(
                student_matricule=student_matricule,
                bloc=bloc_key,
                heures_inscrites=data["heures_inscrites"],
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
    _, heures_inscrites, agg, _ = _compute_student_report_data(db, student_matricule, start, end, heure_min=heure_min, heure_max=heure_max)
    ue_stats = await generate_student_report_by_ue(student_matricule, start, end, heure_min=heure_min, heure_max=heure_max, current_sec=current_sec, db=db)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")

    writer.writerow(["=== RAPPORT ETUDIANT ==="])
    writer.writerow(["Etudiant", student_matricule])
    writer.writerow(["Periode debut", "Periode fin", "heure_min", "heure_max"])
    writer.writerow([
        start.isoformat(),
        end.isoformat(),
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
        heures_inscrites,
        agg["heures_suivies"],
        agg["heures_excusees_parallele"],
        agg["heures_abs_justifiees"],
        agg["heures_abs_non_justifiees"],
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


@router.post("/reports/student/{student_matricule}/export/pdf", tags=["secretariat"])
async def export_student_report_pdf(
    student_matricule: str,
    start: datetime,
    end: datetime,
    heure_min: Optional[time] = None,
    heure_max: Optional[time] = None,
    current_sec: User = Depends(require_secretariat),
    db: Session = Depends(get_db),
):
    """
    Exporte en PDF texte le rapport synthétique + détail UE d'un étudiant.
    """
    assert current_sec.role == RoleEnum.SECRETARIAT

    _, heures_inscrites, agg, _ = _compute_student_report_data(
        db,
        student_matricule,
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
    )
    ue_stats = await generate_student_report_by_ue(
        student_matricule,
        start,
        end,
        heure_min=heure_min,
        heure_max=heure_max,
        current_sec=current_sec,
        db=db,
    )

    lines: List[str] = [
        f"Student: {student_matricule}",
        f"Period start: {start.isoformat()}",
        f"Period end: {end.isoformat()}",
        f"Time min: {heure_min.isoformat() if heure_min else '-'}",
        f"Time max: {heure_max.isoformat() if heure_max else '-'}",
        "",
        "Student summary",
        f"Planned hours: {heures_inscrites:.2f}",
        f"Attended hours: {float(agg['heures_suivies']):.2f}",
        f"Parallel excuse hours: {float(agg['heures_excusees_parallele']):.2f}",
        f"Absence justified hours: {float(agg['heures_abs_justifiees']):.2f}",
        f"Absence non justified hours: {float(agg['heures_abs_non_justifiees']):.2f}",
        "",
        "By UE",
    ]
    for row in ue_stats:
        lines.append(
            (
                f"{row.ue_code} | planned={float(row.heures_inscrites):.2f} | "
                f"attended={float(row.heures_suivies):.2f} | "
                f"abs_non_just={float(row.heures_abs_non_justifiees):.2f}"
            )
        )

    filename = f"rapport_etudiant_{student_matricule}_{start.date()}_{end.date()}.pdf"
    return _pdf_file_response(filename=filename, title="STUDENT REPORT", lines=lines)
