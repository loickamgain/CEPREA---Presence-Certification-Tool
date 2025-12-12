# app/route/student.py
"""
Routes liées au rôle ETUDIANT dans CEPREA.

Fonctionnalités offertes à l'étudiant :
  - Consulter son profil et son statut.
  - Mettre à jour certaines informations personnelles (nom, prénom, date de naissance).
  - Parcourir la liste des UEs disponibles et s'y inscrire.
  - Voir les UEs auxquelles il est inscrit.
  - Visualiser son emploi du temps (sessions) sur une période.
  - Consulter ses présences (avec filtres).
  - Enregistrer sa présence via un code de session (SessionCode).
  - Gérer les justificatifs d'absence (création + consultation).
  - Consulter ses statistiques de présence :
        * synthèse globale sur une période (scope = "ETUDIANT"),
        * détail par UE.
"""

from datetime import datetime, date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.deps import require_student
from app.database.database import get_db
from app.schema.models import (
    RoleEnum,
    User,
    UE,
    StudentUE,
    Session as SessionModel,
    Presence,
    PresenceStatusEnum,
    SessionCode,
    JustificationDocument,
    Report,
    utcnow,
)
from app.schema.schema import (
    UserOut,
    UEOut,
    StudentUEOut,
    SessionOut,
    PresenceOut,
    JustificationDocumentCreate,
    JustificationDocumentOut,
    ReportOut,
    UserSelfUpdate,
    StudentUeStats,
    SessionCheckinRequest,
    StudentEnrollUERequest,

)

router = APIRouter()

# ============================================================
# Fonctions utilitaires de normalisation (cohérentes avec auth.py)
# ============================================================

def _normalize_nom_for_db(nom: str) -> str:
    """
    Nom stocké en BD : tout en MAJUSCULES.
    """
    assert isinstance(nom, str) and nom.strip(), "nom doit être une chaîne non vide"
    return nom.strip().upper()


def _normalize_prenom_for_db(prenom: str) -> str:
    """
    Prénom stocké en BD : première lettre en majuscule, reste en minuscules.
    """
    assert isinstance(prenom, str) and prenom.strip(), "prenom doit être une chaîne non vide"
    prenom = prenom.strip().lower()
    return prenom[0].upper() + prenom[1:]


# ============================================================
# 1. Profil étudiant
# ============================================================

@router.get("/me", response_model=UserOut, tags=["student"])
async def get_profile(
    current_student: User = Depends(require_student),
):
    """
    Retourne le profil complet de l'étudiant courant.
    """
    # Invariant de sécurité : cette route est réservée aux étudiants
    assert current_student.role == RoleEnum.ETUDIANT
    return current_student


@router.patch("/me", tags=["student"])
async def update_profile(
    payload: UserSelfUpdate,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Permet à l'étudiant de mettre à jour certaines informations personnelles :
      - nom
      - prénom
      - date de naissance

    Les contraintes de formatage (nom en MAJ, prénom capitalisé) sont respectées.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    updated = False

    if payload.nom is not None:
        current_student.nom = _normalize_nom_for_db(payload.nom)
        updated = True

    if payload.prenom is not None:
        current_student.prenom = _normalize_prenom_for_db(payload.prenom)
        updated = True

    if payload.date_naissance is not None:
        current_student.date_naissance = payload.date_naissance
        updated = True

    if not updated:
        return {"detail": "Aucune donnée à mettre à jour."}

    db.add(current_student)
    db.commit()
    db.refresh(current_student)

    return {"detail": "Profil mis à jour avec succès."}


# ============================================================
# 2. Gestion des UEs côté étudiant
# ============================================================

@router.get("/ues/available", response_model=List[UEOut], tags=["student"])
async def list_available_ues(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Liste les UEs disponibles pour l'étudiant.

    Ici, on renvoie toutes les UEs auxquelles il n'est PAS encore inscrit.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    # UEs déjà suivies
    links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes_followed = {l.ue_code for l in links}

    # Toutes les UEs non suivies
    if ue_codes_followed:
        ues = (
            db.query(UE)
            .filter(~UE.code.in_(ue_codes_followed))
            .all()
        )
    else:
        ues = db.query(UE).all()

    return ues


@router.get("/ues/my", response_model=List[StudentUEOut], tags=["student"])
async def list_my_ues(
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Liste les UEs auxquelles l'étudiant est actuellement inscrit.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    return links


@router.post("/ues/enroll", response_model=StudentUEOut, tags=["student"])
async def enroll_in_ue(
    payload: StudentEnrollUERequest,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Inscription de l'étudiant courant à une UE.

    Invariants :
      - l'UE doit exister
      - le lien ne doit pas déjà exister (sinon on le renvoie)
    """
    assert current_student.role == RoleEnum.ETUDIANT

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
    Retourne les sessions des UEs suivies par l'étudiant sur une période.

    - Si start / end ne sont pas fournis, on prend une vision hebdomadaire :
        start = maintenant
        end   = maintenant + 7 jours.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = now
    if end is None:
        end = now + timedelta(days=7)

    assert start < end, "La période fournie est invalide : start doit être < end."

    # UEs suivies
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
        .filter(
            SessionModel.ue_code.in_(ue_codes),
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .order_by(SessionModel.start_time.asc())
        .all()
    )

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

    On filtre par date de la session (start_time de Session).
    """
    assert current_student.role == RoleEnum.ETUDIANT

    q = (
        db.query(Presence)
        .join(SessionModel, Presence.session_id == SessionModel.id)
        .filter(Presence.student_matricule == current_student.matricule)
    )

    if start is not None:
        q = q.filter(SessionModel.start_time >= start)
    if end is not None:
        q = q.filter(SessionModel.start_time < end)

    presences = q.all()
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

    Hypothèses :
      - payload.session_code_id correspond à SessionCode.id (UUID encodé dans le QR-code
        ou le code alphanumérique).
      - Le SessionCode est :
          * non expiré (expires_at > now)
          * non consommé (consumed = False)

    Étapes :
      1. Récupérer le SessionCode.
      2. Vérifier validité (expiration + non consommé).
      3. Récupérer la Session associée.
      4. Vérifier que l'étudiant est inscrit à l'UE de cette Session.
      5. Créer ou mettre à jour la présence de l'étudiant (status = PRESENT).
      6. Marquer SessionCode comme consommé pour éviter les réutilisations.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()

    sc = db.get(SessionCode, payload.session_code_id)
    if not sc:
        raise HTTPException(status_code=404, detail="Code de session invalide.")

    # Vérifier expiration
    if sc.expires_at <= now:
        raise HTTPException(status_code=400, detail="Ce code de session a expiré.")

    # Vérifier consommation
    if sc.consumed:
        raise HTTPException(status_code=400, detail="Ce code de session a déjà été utilisé.")

    # Session associée
    session = db.get(SessionModel, sc.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session associée introuvable.")

    # Vérifier que l'étudiant est inscrit à l'UE
    enrollment = db.get(StudentUE, (current_student.matricule, sc.ue_code))
    if not enrollment:
        raise HTTPException(
            status_code=403,
            detail="Vous n'êtes pas inscrit à cette UE. Impossible d'enregistrer la présence.",
        )

    # Chercher une présence existante pour cette session
    presence = (
        db.query(Presence)
        .filter(
            Presence.student_matricule == current_student.matricule,
            Presence.session_id == session.id,
        )
        .first()
    )

    heures_comptees = float(session.duree_heures or 0.0)

    if presence:
        # On met simplement à jour le statut et les heures comptées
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

    # Marquer le SessionCode comme consommé
    sc.consumed = True
    sc.consumed_at = now

    db.add(sc)
    db.commit()
    db.refresh(presence)

    # Invariant : la présence est bien marquée comme PRESENT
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
    """
    Permet à l'étudiant de déposer un justificatif d'absence.

    Remarques importantes :
      - La gestion réelle du fichier (upload, stockage) doit être gérée
        par une autre couche (API de fichiers, stockage sur disque ou S3, etc.).
        Ici, on enregistre seulement la référence dans `fichier_ref`.
      - Le modèle JustificationDocument est lié à une Presence.
      - On vérifie que la Presence appartient BIEN à l'étudiant courant.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    presence = db.get(Presence, payload.presence_id)
    if not presence:
        raise HTTPException(status_code=404, detail="Présence introuvable.")

    if presence.student_matricule != current_student.matricule:
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez déposer un justificatif que pour vos propres présences.",
        )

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
    """
    Liste tous les justificatifs déposés par l'étudiant.

    On joint sur Presence pour filtrer par student_matricule.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    justifs = (
        db.query(JustificationDocument)
        .join(Presence, JustificationDocument.presence_id == Presence.id)
        .filter(Presence.student_matricule == current_student.matricule)
        .all()
    )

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
    Statistiques personnelles de l'étudiant sur une période donnée.

    Calculs :
      - heures_inscrites : somme des durées des sessions des UEs auxquelles
        l'étudiant est inscrit (dans la période)
      - heures_suivies : somme des heures_comptees des présences status = PRESENT
      - heures_excusees_parallele : somme heures_comptees status = EXCUSE_PARALLELE
      - heures_abs_justifiees : somme heures_comptees status = ABSENCE_JUSTIFIEE
      - heures_abs_non_justifiees : somme heures_comptees status = ABSENCE_NON_JUSTIFIEE

    Le résultat est persisté dans la table Report avec scope = 'ETUDIANT'.
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        # Par défaut : début approximatif de l'année académique
        start = datetime(now.year, 9, 1, tzinfo=now.tzinfo)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    # 1. UEs suivies par l'étudiant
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
        # 2. Sessions des UEs suivies dans la période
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

        # 3. Présences de l'étudiant sur ces sessions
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
            if p.status == PresenceStatusEnum.PRESENT:
                heures_suivies += h
            elif p.status == PresenceStatusEnum.EXCUSE_PARALLELE:
                heures_excusees_parallele += h
            elif p.status == PresenceStatusEnum.ABSENCE_JUSTIFIEE:
                heures_abs_justifiees += h
            elif p.status == PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE:
                heures_abs_non_justifiees += h

    # 4. Persistance dans Report (scope = 'ETUDIANT')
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

    # Invariants de cohérence
    assert report.scope == "ETUDIANT"
    assert report.student_matricule == current_student.matricule
    assert report.heures_inscrites >= 0.0
    assert report.heures_suivies >= 0.0

    db.add(report)
    db.commit()
    db.refresh(report)

    return report


@router.get(
    "/stats/by-ue",
    response_model=List[StudentUeStats],
    tags=["student"],
)
async def get_personal_stats_by_ue(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_student: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Statistiques détaillées par UE pour l'étudiant courant sur une période.

    Pour chaque UE suivie :
      - heures_inscrites
      - heures_suivies
      - heures_excusees_parallele
      - heures_abs_justifiees
      - heures_abs_non_justifiees
    """
    assert current_student.role == RoleEnum.ETUDIANT

    now = utcnow()
    if start is None:
        start = datetime(now.year, 9, 1, tzinfo=now.tzinfo)
    if end is None:
        end = now

    assert start < end, "La période fournie est invalide : start doit être < end."

    # 1. UEs suivies par l'étudiant
    ue_links = (
        db.query(StudentUE)
        .filter(StudentUE.user_matricule == current_student.matricule)
        .all()
    )
    ue_codes = [l.ue_code for l in ue_links]

    if not ue_codes:
        return []

    # 2. Sessions des UEs suivies dans la période
    sessions = (
        db.query(SessionModel)
        .filter(
            SessionModel.ue_code.in_(ue_codes),
            SessionModel.start_time >= start,
            SessionModel.start_time < end,
        )
        .all()
    )

    # Regrouper les sessions par UE
    ue_sessions_map = {}  # ue_code -> [sessions]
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
   