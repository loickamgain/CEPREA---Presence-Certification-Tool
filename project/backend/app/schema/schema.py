# schemas.py

from pydantic import BaseModel, ConfigDict
from datetime import date, datetime, time
from typing import Optional, List, Dict, Any
from decimal import Decimal


from .models import (
    RoleEnum,
    UserStatusEnum,
    SessionTypeEnum,
    PresenceStatusEnum,
    JustifTypeEnum,
)

# =====================================================
# USER
# =====================================================

class UserBase(BaseModel):
    matricule: str
    nom: str
    prenom: str
    email: str
    role: RoleEnum
    status: UserStatusEnum
    date_naissance: Optional[date] = None


class UserCreate(BaseModel):
    matricule: str
    nom: str
    prenom: str
    email: str
    password: str  # mot de passe en clair côté API, hashé ensuite dans le backend
    role: RoleEnum
    date_naissance: Optional[date] = None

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


class UserOut(UserBase):
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)



# Version allégée pour imbriquer dans d'autres schémas
class UserMini(BaseModel):
    matricule: str
    nom: str
    prenom: str
    email: str
    role: RoleEnum

    model_config = ConfigDict(from_attributes=True)



# =====================================================
# UE
# =====================================================

class UEBase(BaseModel):
    code: str
    nom: str
    credits: Optional[int] = None
    bloc: Optional[str] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None


class UECreate(BaseModel):
    code: str
    nom: str
    credits: Optional[int] = None
    bloc: Optional[str] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None

class UEUpdate(BaseModel):
    nom: Optional[str] = None
    credits: Optional[int] = None
    bloc: Optional[str] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None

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
    prof_matricule: Optional[str] = None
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
    prof_matricule: Optional[str] = None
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
    prof_matricule: Optional[str] = None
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
    # professeur: Optional[UserMini] = None
    # location: Optional[LocationOut] = None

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
    ue_code: str
    nonce: str
    signature: str
    expires_at: datetime
    consumed: bool = False
    consumed_at: Optional[datetime] = None


class SessionCodeCreate(BaseModel):
    session_id: str
    ue_code: str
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
    heures_comptees: Optional[float] = None
    horodatage: datetime


class PresenceCreate(BaseModel):
    student_matricule: str
    session_id: str
    status: PresenceStatusEnum
    heures_comptees: Optional[float] = None


class PresenceUpdate(BaseModel):
    """
    Payload pour mettre à jour une présence existante.
    """
    status: Optional[PresenceStatusEnum] = None
    heures_comptees: Optional[float] = None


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

    model_config = ConfigDict(from_attributes=True)



# =====================================================
# REPORTS
# =====================================================

class ReportBase(BaseModel):
    scope: str  # 'UE' / 'ETUDIANT' / 'GLOBAL'
    student_matricule: Optional[str] = None
    ue_code: Optional[str] = None

    periode_debut: datetime
    periode_fin: datetime

    heures_inscrites: Optional[float] = None
    heures_suivies: Optional[float] = None
    heures_excusees_parallele: Optional[float] = None
    heures_abs_justifiees: Optional[float] = None
    heures_abs_non_justifiees: Optional[float] = None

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
    date_naissance: Optional[date] = None


class StudentUeStats(BaseModel):
    """
    Statistiques détaillées pour une UE donnée pour l'étudiant courant
    sur une période.
    """
    ue_code: str
    ue_intitule: Optional[str] = None
    bloc: Optional[str] = None

    heures_inscrites: float
    heures_suivies: float
    heures_excusees_parallele: float
    heures_abs_justifiees: float
    heures_abs_non_justifiees: float


class SessionCheckinRequest(BaseModel):
    """
    Payload pour l'enregistrement de présence via un code de session.

    Hypothèse simplifiée :
      - le champ `session_code_id` correspond à l'ID du SessionCode (UUID),
        tel que décodé depuis le QR-code ou le code alphanumérique.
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

    heures_inscrites: float
    heures_suivies: float
    heures_excusees_parallele: float
    heures_abs_justifiees: float
    heures_abs_non_justifiees: float


class GlobalProfessorStats(BaseModel):
    """
    Statistiques globales agrégées par professeur sur une période.
    """
    prof_matricule: str
    prof_nom: Optional[str] = None
    prof_prenom: Optional[str] = None

    heures_inscrites: float
    heures_suivies: float
    heures_excusees_parallele: float
    heures_abs_justifiees: float
    heures_abs_non_justifiees: float


class GlobalBlocStats(BaseModel):
    """
    Statistiques globales agrégées par bloc d'études (UE.bloc) sur une période.
    """
    bloc: str

    heures_inscrites: float
    heures_suivies: float
    heures_excusees_parallele: float
    heures_abs_justifiees: float
    heures_abs_non_justifiees: float


class StudentUeStatsForSecretariat(BaseModel):
    """
    Statistiques détaillées par UE pour un étudiant donné (vue secrétariat).
    """
    student_matricule: str
    ue_code: str
    ue_intitule: Optional[str] = None
    bloc: Optional[str] = None

    heures_inscrites: float
    heures_suivies: float
    heures_excusees_parallele: float
    heures_abs_justifiees: float
    heures_abs_non_justifiees: float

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
    heures_comptees: Optional[float] = None


class ManualPresenceCreate(BaseModel):
    """
    Payload pour marquer manuellement une présence sur une session.
    """
    student_matricule: str
    status: PresenceStatusEnum = PresenceStatusEnum.PRESENT
    heures_comptees: Optional[float] = None


class ProfessorUeStats(BaseModel):
    """
    Statistiques simples par UE pour un professeur :
      - heures totales planifiées
      - heures réellement suivies (présences)
    """
    ue_code: str
    ue_nom: Optional[str] = None

    heures_inscrites: float
    heures_suivies: float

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

