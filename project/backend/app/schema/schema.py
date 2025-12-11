# schemas.py

from datetime import date, datetime
from typing import Optional, List, Dict, Any

from pydantic import BaseModel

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
    updated_at: datetime

    class Config:
        orm_mode = True


# Version allégée pour imbriquer dans d'autres schémas
class UserMini(BaseModel):
    matricule: str
    nom: str
    prenom: str
    email: str
    role: RoleEnum

    class Config:
        orm_mode = True


# =====================================================
# UE
# =====================================================

class UEBase(BaseModel):
    code: str
    nom: str
    credits: Optional[int] = None
    bloc: Optional[int] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None


class UECreate(BaseModel):
    code: str
    nom: str
    credits: Optional[int] = None
    bloc: Optional[int] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None

class UEUpdate(BaseModel):
    nom: Optional[str] = None
    credits: Optional[int] = None
    bloc: Optional[int] = None
    quadri: Optional[int] = None
    nb_heures_cm: Optional[float] = None
    nb_heures_tp: Optional[float] = None

class UEOut(UEBase):
    class Config:
        orm_mode = True


# =====================================================
# LOCATION
# =====================================================

class LocationBase(BaseModel):
    nom: str
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationCreate(BaseModel):
    nom: str
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationUpdate(BaseModel):
    capacite: Optional[int] = None
    batiment: Optional[str] = None


class LocationOut(LocationBase):
    class Config:
        orm_mode = True


# =====================================================
# SESSION
# =====================================================

class SessionBase(BaseModel):
    ue_code: str
    prof_matricule: str
    location_nom: str
    session_type: SessionTypeEnum
    jour: date
    start_time: datetime
    end_time: datetime
    duree_heures: Optional[float] = None
    groupe: Optional[str] = None


class SessionCreate(BaseModel):
    ue_code: str
    prof_matricule: str
    location_nom: str
    session_type: SessionTypeEnum
    jour: date
    start_time: datetime
    end_time: datetime
    duree_heures: Optional[float] = None
    groupe: Optional[str] = None


class SessionUpdate(BaseModel):
    ue_code: Optional[str] = None
    prof_matricule: Optional[str] = None
    location_nom: Optional[str] = None
    session_type: Optional[SessionTypeEnum] = None
    jour: Optional[date] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duree_heures: Optional[float] = None
    groupe: Optional[str] = None


class SessionOut(SessionBase):
    id: str
    # On peut inclure quelques infos détaillées si on veut
    # ue: Optional[UEOut] = None
    # professeur: Optional[UserMini] = None
    # location: Optional[LocationOut] = None

    class Config:
        orm_mode = True


# =====================================================
# STUDENT_UE / TEACHER_UE (tables d'association)
# =====================================================

class StudentUEBase(BaseModel):
    user_matricule: str
    ue_code: str


class StudentUECreate(StudentUEBase):
    pass


class StudentUEOut(StudentUEBase):
    class Config:
        orm_mode = True


class TeacherUEBase(BaseModel):
    user_matricule: str
    ue_code: str


class TeacherUECreate(TeacherUEBase):
    pass


class TeacherUEOut(TeacherUEBase):
    class Config:
        orm_mode = True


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

    class Config:
        orm_mode = True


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
    status: Optional[PresenceStatusEnum] = None
    heures_comptees: Optional[float] = None


class PresenceOut(PresenceBase):
    id: str

    class Config:
        orm_mode = True


# Version pour un étudiant qui consulte l’historique
class PresenceWithSession(PresenceOut):
    session: Optional[SessionOut] = None

    class Config:
        orm_mode = True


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

    class Config:
        orm_mode = True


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

    class Config:
        orm_mode = True
