# schemas.py

# ============================================================
# Standard library
# ============================================================
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any, Dict, List, Optional

# ============================================================
# Third-party libraries
# ============================================================
from pydantic import BaseModel, ConfigDict, Field

# ============================================================
# Application models
# ============================================================
from .models import (
    JustifTypeEnum,
    PresenceStatusEnum,
    RoleEnum,
    SessionTypeEnum,
    UserStatusEnum,
)

# =====================================================
# USER
# =====================================================

class UserRegister(BaseModel):
    """
    Inscription 'publique' à la plateforme :
    - l'utilisateur fournit nom, prénom, date de naissance, rôle, mot de passe
    - le backend génère matricule + email
    """
    nom: str              # nom de famille (ex: "KAMGAIN MEUPIAP")
    prenom: str           # prénom(s) (ex: "Loic Franck")
    date_naissance: date
    role: RoleEnum
    password: str         # en clair, sera hashé côté backend


class UserUpdate(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[RoleEnum] = None
    status: Optional[UserStatusEnum] = None
    date_naissance: Optional[date] = None

class UserOut(BaseModel):
    """
    Représentation complète d'un utilisateur renvoyée par l'API.
    """
    matricule: str
    nom: str
    prenom: str
    email: str
    role: RoleEnum
    status: UserStatusEnum
    date_naissance: date
    photo_url: Optional[str] = None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Version allégée pour imbriquer dans d'autres schémas
class UserMini(BaseModel):
    matricule: str
    nom: str
    prenom: str
    email: str
    role: RoleEnum
    photo_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class UserSelfUpdate(BaseModel):
    """
    Données que l'étudiant et le professeur sont autorisés à modifier lui-même.

    On ne permet PAS la modification de :
      - matricule
      - email institutionnel
      - rôle
      - statut
    """
    nom: Optional[str] = None
    prenom: Optional[str] = None


class UserPhotoUpdate(BaseModel):
    """
    Mise à jour de la photo de profil (URL ou data URL).
    """
    photo_url: Optional[str] = Field(default=None, max_length=60000)

# =====================================================
# UEd
# =====================================================

class UEBase(BaseModel):
    code: str
    nom: str
    credits: Optional[int] = None
    bloc: Optional[str] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[Decimal] = None
    nb_heures_tp: Optional[Decimal] = None


class UECreate(UEBase):
    pass

class UEUpdate(BaseModel):
    nom: Optional[str] = None
    credits: Optional[int] = None
    bloc: Optional[str] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[Decimal] = None
    nb_heures_tp: Optional[Decimal] = None

class UEOut(UEBase):
    model_config = ConfigDict(from_attributes=True)



# =====================================================
# LOCATION
# =====================================================

class LocationBase(BaseModel):
    nom: str
    type_salle: Optional[str] = None
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationCreate(BaseModel):
    nom: str
    type_salle: Optional[str] = None
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationUpdate(BaseModel):
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationOut(LocationBase):
    model_config = ConfigDict(from_attributes=True)



# =====================================================
# SESSION
# =====================================================

class SessionBase(BaseModel):
    ue_code: str
    is_distance: bool = False
    location_nom: Optional[str] = None
    session_type: SessionTypeEnum
    jour: date
    start_time: time
    end_time: time
    duree_heures: Optional[Decimal] = None
    groupe: Optional[str] = None


class SessionCreate(BaseModel):
    ue_code: str
    is_distance: bool = False
    location_nom: Optional[str] = None
    session_type: SessionTypeEnum
    jour: date
    start_time: time
    end_time: time
    duree_heures: Optional[Decimal] = None
    groupe: Optional[str] = None


class SessionUpdate(BaseModel):
    ue_code: Optional[str] = None
    is_distance: Optional[bool] = None
    location_nom: Optional[str] = None
    session_type: Optional[SessionTypeEnum] = None
    jour: Optional[date] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    duree_heures: Optional[Decimal] = None
    groupe: Optional[str] = None


class SessionOut(SessionBase):
    id: str
    # On peut inclure quelques infos détaillées si on veut
    # ue: Optional[UEOut] = None
    # location: Optional[LocationOut] = None
    location_key: str 
    profs: List[UserMini] = Field(default_factory=list)
    model_config = ConfigDict(from_attributes=True)



# =====================================================
# STUDENT_UE / TEACHER_UE (tables d'association)
# =====================================================

class StudentUEBase(BaseModel):
    user_matricule: str
    ue_code: str


class StudentUECreate(StudentUEBase):
    pass


class StudentUEOut(StudentUEBase):
    model_config = ConfigDict(from_attributes=True)



class TeacherUEBase(BaseModel):
    user_matricule: str
    ue_code: str


class TeacherUECreate(TeacherUEBase):
    pass


class TeacherUEOut(TeacherUEBase):
    model_config = ConfigDict(from_attributes=True)



# =====================================================
# SESSION CODES
# =====================================================

class SessionCodeBase(BaseModel):
    session_id: str
    nonce: str
    signature: str
    expires_at: datetime
    consumed: bool = False
    consumed_at: Optional[datetime] = None


class SessionCodeCreate(BaseModel):
    session_id: str
    nonce: str
    signature: str
    expires_at: datetime


class SessionCodeOut(SessionCodeBase):
    id: str

    model_config = ConfigDict(from_attributes=True)



# =====================================================
# PRESENCE
# =====================================================

class PresenceBase(BaseModel):
    student_matricule: str
    session_id: str
    status: PresenceStatusEnum
    heures_comptees: Optional[Decimal] = None
    horodatage: datetime


class PresenceCreate(BaseModel):
    student_matricule: str
    session_id: str
    status: PresenceStatusEnum
    heures_comptees: Optional[Decimal] = None


class PresenceUpdate(BaseModel):
    """
    Payload pour mettre à jour une présence existante.
    """
    status: Optional[PresenceStatusEnum] = None
    heures_comptees: Optional[Decimal] = None


class PresenceOut(PresenceBase):
    id: str

    model_config = ConfigDict(from_attributes=True)



# Version pour un étudiant qui consulte l’historique
class PresenceWithSession(PresenceOut):
    session: Optional[SessionOut] = None

    model_config = ConfigDict(from_attributes=True)



# =====================================================
# JUSTIFICATION DOCUMENTS
# =====================================================

class JustificationDocumentBase(BaseModel):
    presence_id: str
    justif_type: JustifTypeEnum
    fichier_ref: str
    intitule: str
    date_depot: datetime


class JustificationDocumentCreate(BaseModel):
    presence_id: str
    justif_type: JustifTypeEnum
    fichier_ref: str
    intitule: str


class JustificationDocumentOut(JustificationDocumentBase):
    id: str
    decision_status: str = "PENDING"
    decision_comment: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ProfessorJustificationOut(BaseModel):
    id: str
    presence_id: str
    justif_type: JustifTypeEnum
    fichier_ref: str
    intitule: str
    date_depot: datetime

    presence_status: PresenceStatusEnum
    student_matricule: str
    session_id: str
    ue_code: str
    session_jour: date
    session_start_time: time
    session_end_time: time


# =====================================================
# REPORTS
# =====================================================

class ReportBase(BaseModel):
    scope: str  # 'UE' / 'ETUDIANT' / 'GLOBAL'
    student_matricule: Optional[str] = None
    ue_code: Optional[str] = None

    periode_debut: datetime
    periode_fin: datetime

    heures_inscrites: Optional[Decimal] = None
    heures_suivies: Optional[Decimal] = None
    heures_excusees_parallele: Optional[Decimal] = None
    heures_abs_justifiees: Optional[Decimal] = None
    heures_abs_non_justifiees: Optional[Decimal] = None
    par_type_cm: Optional[Dict[str, Any]] = None
    par_type_tp: Optional[Dict[str, Any]] = None

    generated_by: str
    date_generation: datetime


class ReportCreate(BaseModel):
    scope: str
    student_matricule: Optional[str] = None
    ue_code: Optional[str] = None
    periode_debut: datetime
    periode_fin: datetime


class ReportOut(ReportBase):
    id: str

    model_config = ConfigDict(from_attributes=True)


# ============================================================
# Modèles Pydantic spécifiques au module étudiant
# ============================================================

class StudentUeStats(BaseModel):
    """
    Statistiques détaillées pour une UE donnée pour l'étudiant courant
    sur une période.
    """
    ue_code: str
    ue_intitule: Optional[str] = None
    bloc: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class StudentUePresencePoint(BaseModel):
    """
    Point temporel de présence/absence pour un étudiant.
    """
    date: date
    present: int
    excuse_parallele: int
    absence_justifiee: int
    absence_non_justifiee: int


class StudentUePresenceSeries(BaseModel):
    """
    Série temporelle de présences/absences par UE (étudiant).
    """
    ue_code: str
    ue_intitule: Optional[str] = None
    points: List[StudentUePresencePoint] = Field(default_factory=list)

class SessionCheckinRequest(BaseModel):
    """
    Payload pour l'enregistrement de présence via un code de session.

    Hypothèse simplifiée :
      - le champ `session_code_id` correspond soit :
          * à l'ID du SessionCode (UUID), tel que décodé depuis le QR-code,
          * au code alphanumérique affiché (nonce) saisi manuellement.
    En production, on pourrait encapsuler nonce + signature dans une chaîne
    plus complexe, et ajouter une vérification cryptographique.
    """
    session_code_id: str


class StudentEnrollUERequest(BaseModel):
    """
    Payload pour l’inscription à une UE par l’étudiant lui-même.
    """
    ue_code: str

# ============================================================
# Pydantic models pour les statistiques / rapports
# ============================================================

class GlobalUeStats(BaseModel):
    """
    Statistiques globales agrégées par UE sur une période.
    """
    ue_code: str
    ue_intitule: Optional[str] = None
    bloc: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class GlobalProfessorStats(BaseModel):
    """
    Statistiques globales agrégées par professeur sur une période.
    """
    prof_matricule: str
    prof_nom: Optional[str] = None
    prof_prenom: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class GlobalBlocStats(BaseModel):
    """
    Statistiques globales agrégées par bloc d'études (UE.bloc) sur une période.
    """
    bloc: str

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class StudentUeStatsForSecretariat(BaseModel):
    """
    Statistiques détaillées par UE pour un étudiant donné (vue secrétariat).
    """
    student_matricule: str
    ue_code: str
    ue_intitule: Optional[str] = None
    bloc: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class StudentProfessorStatsForSecretariat(BaseModel):
    """
    Statistiques détaillées par professeur pour un étudiant donné (vue secrétariat).
    """
    student_matricule: str
    prof_matricule: str
    prof_nom: Optional[str] = None
    prof_prenom: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class StudentBlocStatsForSecretariat(BaseModel):
    """
    Statistiques détaillées par bloc pour un étudiant donné (vue secrétariat).
    """
    student_matricule: str
    bloc: str

    heures_inscrites: Decimal
    heures_suivies: Decimal
    heures_excusees_parallele: Decimal
    heures_abs_justifiees: Decimal
    heures_abs_non_justifiees: Decimal


class MessageOut(BaseModel):
    """
    Message dans la boîte de réception utilisateur.
    """
    id: str
    recipient_matricule: str
    sender_matricule: Optional[str] = None
    message_type: str
    title: str
    body: str
    metadata: Optional[Dict[str, Any]] = Field(
        default=None,
        validation_alias="metadata_",
        serialization_alias="metadata",
    )
    created_at: datetime
    read_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

# ============================================================
# Modèles Pydantic spécifiques au module professeur
# ============================================================

class ProfessorEnrollUERequest(BaseModel):
    """
    Payload pour l’inscription d’un professeur à une UE (TeacherUE).
    """
    ue_code: str


class SessionCodeWithDisplay(BaseModel):
    """
    Représentation d’un SessionCode incluant :
      - l’objet SessionCode (ORM -> Pydantic)
      - le code alphanumérique à afficher (nonce)
      - le payload à encoder dans le QR (ici l'id du SessionCode)
    """
    session_code: SessionCodeOut
    code_alphanum: str
    qr_payload: str


class SessionPresenceStudent(BaseModel):
    """
    Représentation de la présence d’un étudiant dans une session
    telle que vue par le professeur.
    """
    student_matricule: str
    student_nom: str
    student_prenom: str

    presence_id: Optional[str] = None
    status: Optional[PresenceStatusEnum] = None
    heures_comptees: Optional[Decimal] = None


class ManualPresenceCreate(BaseModel):
    """
    Payload pour marquer manuellement une présence sur une session.
    """
    student_matricule: str
    status: PresenceStatusEnum = PresenceStatusEnum.PRESENT
    heures_comptees: Optional[Decimal] = None


class ProfessorUeStats(BaseModel):
    """
    Statistiques simples par UE pour un professeur :
      - heures totales planifiées
      - heures réellement suivies (présences)
    """
    ue_code: str
    ue_nom: Optional[str] = None

    heures_inscrites: Decimal
    heures_suivies: Decimal


class ProfessorUePresencePoint(BaseModel):
    """
    Point temporel de présence/absence agrégé.
    """
    date: date
    present: int
    excuse_parallele: int
    absence_justifiee: int
    absence_non_justifiee: int


class ProfessorUePresenceSeries(BaseModel):
    """
    Série temporelle de présences/absences par UE.
    """
    ue_code: str
    ue_nom: Optional[str] = None
    points: List[ProfessorUePresencePoint] = Field(default_factory=list)

# ============================================================
# Modèles Pydantic spécifiques au module admin
# ============================================================

class AdminCreateUserRequest(BaseModel):
    """
    Données nécessaires pour la création manuelle d'un utilisateur.

    Remarques :
      - pour les rôles ETUDIANT / PROFESSEUR / SECRETARIAT :
          * si email est omis, il est généré automatiquement
          * si matricule est omis, il est généré automatiquement
      - pour le rôle ADMIN :
          * email et matricule DOIVENT être fournis (pour éviter les
            suppositions sur un format d'email/matricule qui n'a pas
            été spécifié dans l'énoncé).
    """
    nom: str
    prenom: str
    date_naissance: date
    role: RoleEnum
    password: str
    email: Optional[str] = None
    matricule: Optional[str] = None
    status: Optional[UserStatusEnum] = UserStatusEnum.PENDING


class AdminUpdateUserRequest(BaseModel):
    """
    Données modifiables par l'admin pour un utilisateur existant.
    """
    nom: Optional[str] = None
    prenom: Optional[str] = None
    date_naissance: Optional[date] = None
    role: Optional[RoleEnum] = None
    status: Optional[UserStatusEnum] = None
    email: Optional[str] = None
    password: Optional[str] = None  # pour reset le mot de passe


class AdminStatusUpdate(BaseModel):
    """
    Payload générique pour changer le statut d'un utilisateur.
    """
    status: UserStatusEnum


class AdminOverviewStats(BaseModel):
    """
    Résumé global du système pour le tableau de bord admin.
    """
    total_users: int
    users_by_role: Dict[str, int]
    users_by_status: Dict[str, int]

    total_ues: int
    total_sessions: int
    total_presences: int
    total_reports: int

