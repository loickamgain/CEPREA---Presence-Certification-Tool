from datetime import datetime, timezone
import enum
import uuid

from sqlalchemy import (
    Column,
    String,
    Integer,
    Date,
    Time,
    DateTime,
    Boolean,
    Enum,
    Numeric,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.dialects.mysql import JSON
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

# petite fonction utilitaire pour avoir un datetime en UTC **avec timezone**
def utcnow() -> datetime:
    return datetime.now(timezone.utc)

# =========================
# ENUMS selon ton schéma
# =========================

class RoleEnum(str, enum.Enum):
    ETUDIANT = "ETUDIANT"
    PROFESSEUR = "PROFESSEUR"
    SECRETARIAT = "SECRETARIAT"
    ADMIN = "ADMIN"


class UserStatusEnum(str, enum.Enum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    REFUSED = "REFUSED"
    SUSPENDED = "SUSPENDED"


class SessionTypeEnum(str, enum.Enum):
    CM = "CM"
    TP = "TP"


class PresenceStatusEnum(str, enum.Enum):
    PRESENT = "PRESENT"
    EXCUSE_PARALLELE = "EXCUSE_PARALLELE"
    ABSENCE_JUSTIFIEE = "ABSENCE_JUSTIFIEE"
    ABSENCE_NON_JUSTIFIEE = "ABSENCE_NON_JUSTIFIEE"


class JustifTypeEnum(str, enum.Enum):
    MEDICAL = "MEDICAL"
    TRAIN_DELAY = "TRAIN_DELAY"
    OTHER = "OTHER"


# =========================
# TABLE users
# =========================

class User(Base):
    __tablename__ = "users"

    matricule = Column(String(30), primary_key=True)  # PK
    nom = Column(String(100), nullable=False)
    prenom = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum(RoleEnum), nullable=False)
    status = Column(Enum(UserStatusEnum), nullable=False, default=UserStatusEnum.PENDING)
    date_naissance = Column(Date, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=True)

    # Relations
    sessions_enseignees = relationship("Session", back_populates="professeur", foreign_keys="Session.prof_matricule")

    student_ues = relationship("StudentUE", back_populates="student")
    teacher_ues = relationship("TeacherUE", back_populates="teacher")

    presences = relationship("Presence", back_populates="student", foreign_keys="Presence.student_matricule")
    reports_generated = relationship("Report", back_populates="generated_by_user", foreign_keys="Report.generated_by")


# =========================
# TABLE ues
# =========================

class UE(Base):
    __tablename__ = "ues"

    code = Column(String(20), primary_key=True)  # PK
    nom = Column(String(255), nullable=False)
    credits = Column(Integer, nullable=True)
    bloc = Column(String(20), nullable=True)
    quadri = Column(Integer, nullable=True)
    nb_heures_cm = Column(Numeric(5, 2), nullable=True)   # decimal
    nb_heures_tp = Column(Numeric(5, 2), nullable=True)   # decimal

    # Relations
    sessions = relationship("Session", back_populates="ue")

    student_ues = relationship("StudentUE", back_populates="ue")
    teacher_ues = relationship("TeacherUE", back_populates="ue")

    session_codes = relationship("SessionCode", back_populates="ue")
    reports = relationship("Report", back_populates="ue")


# =========================
# TABLE locations
# =========================

class Location(Base):
    __tablename__ = "locations"

    nom = Column(String(100), primary_key=True)  # PK
    type_salle = Column(String(50), nullable=True)
    capacite = Column(Integer, nullable=True)
    batiment = Column(String(100), nullable=True)

    # Relations
    sessions = relationship("Session", back_populates="location")


# =========================
# TABLE sessions
# =========================

class Session(Base):
    __tablename__ = "sessions"

    # Dans l'UML : id : UUID
    # On mappe sur String(10) (format UUID texte)
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    ue_code = Column(String(20), ForeignKey("ues.code"), nullable=False)
    prof_matricule = Column(String(30), ForeignKey("users.matricule"), nullable=True)
    location_nom = Column(String(100), ForeignKey("locations.nom"), nullable=True)

    session_type = Column(Enum(SessionTypeEnum), nullable=False)
    jour = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    duree_heures = Column(Numeric(5, 2), nullable=True)
    groupe = Column(String(50), nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "ue_code",
            "jour",
            "location_nom",
            "start_time",
            "end_time",
            name="uq_sessions_location_start_end",
        ),
    )

    # Relations
    ue = relationship("UE", back_populates="sessions")
    professeur = relationship("User", back_populates="sessions_enseignees")
    location = relationship("Location", back_populates="sessions")

    session_codes = relationship("SessionCode", back_populates="session", cascade="all, delete-orphan")
    presences = relationship("Presence", back_populates="session", cascade="all, delete-orphan")


# =========================
# TABLE student_ues
# =========================

class StudentUE(Base):
    __tablename__ = "student_ues"

    user_matricule = Column(String(30), ForeignKey("users.matricule"), primary_key=True)
    ue_code = Column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    student = relationship("User", back_populates="student_ues")
    ue = relationship("UE", back_populates="student_ues")


# =========================
# TABLE teacher_ues
# =========================

class TeacherUE(Base):
    __tablename__ = "teacher_ues"

    user_matricule = Column(String(30), ForeignKey("users.matricule"), primary_key=True)
    ue_code = Column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    teacher = relationship("User", back_populates="teacher_ues")
    ue = relationship("UE", back_populates="teacher_ues")


# =========================
# TABLE session_codes
# =========================

class SessionCode(Base):
    __tablename__ = "session_codes"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))  # UUID

    session_id = Column(String(36), ForeignKey("sessions.id"), nullable=False)
    ue_code = Column(String(20), ForeignKey("ues.code"), nullable=False)

    nonce = Column(String(255), nullable=False)
    signature = Column(String(255), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    consumed = Column(Boolean, default=False, nullable=False)
    consumed_at = Column(DateTime, nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "session_id",
            "nonce",
            name="uq_session_codes_session_nonce",
        ),
    )

    # Relations
    session = relationship("Session", back_populates="session_codes")
    ue = relationship("UE", back_populates="session_codes")


# =========================
# TABLE presences
# =========================

class Presence(Base):
    __tablename__ = "presences"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))  # UUID

    student_matricule = Column(String(30), ForeignKey("users.matricule"), nullable=False)
    session_id = Column(String(36), ForeignKey("sessions.id"), nullable=False)

    status = Column(Enum(PresenceStatusEnum), nullable=False)
    heures_comptees = Column(Numeric(5, 2), nullable=True)
    horodatage = Column(DateTime, default=utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "student_matricule",
            "session_id",
            name="uq_presences_student_session",
        ),
    )

    # Relations
    student = relationship("User", back_populates="presences")
    session = relationship("Session", back_populates="presences")
    justifications = relationship("JustificationDocument", back_populates="presence", cascade="all, delete-orphan")


# =========================
# TABLE justification_documents
# =========================

class JustificationDocument(Base):
    __tablename__ = "justification_documents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))  # UUID

    presence_id = Column(String(36), ForeignKey("presences.id"), nullable=False)

    justif_type = Column(Enum(JustifTypeEnum), nullable=False)
    fichier_ref = Column(String(255), nullable=False)
    intitule = Column(String(255), nullable=False)
    date_depot = Column(DateTime, default=utcnow, nullable=False)

    # Relations
    presence = relationship("Presence", back_populates="justifications")


# =========================
# TABLE reports
# =========================

class Report(Base):
    __tablename__ = "reports"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))  # UUID

    scope = Column(String(50), nullable=False)  # 'UE' / 'ETUDIANT' / 'GLOBAL'

    student_matricule = Column(String(30), ForeignKey("users.matricule"), nullable=True)
    ue_code = Column(String(20), ForeignKey("ues.code"), nullable=True)

    periode_debut = Column(DateTime, nullable=False)
    periode_fin = Column(DateTime, nullable=False)

    heures_inscrites = Column(Numeric(6, 2), nullable=True)
    heures_suivies = Column(Numeric(6, 2), nullable=True)
    heures_excusees_parallele = Column(Numeric(6, 2), nullable=True)
    heures_abs_justifiees = Column(Numeric(6, 2), nullable=True)
    heures_abs_non_justifiees = Column(Numeric(6, 2), nullable=True)

    par_type_cm = Column(JSON, nullable=True)
    par_type_tp = Column(JSON, nullable=True)

    generated_by = Column(String(30), ForeignKey("users.matricule"), nullable=False)
    date_generation = Column(DateTime, default=utcnow, nullable=False)

    # Relations
    ue = relationship("UE", back_populates="reports")
    generated_by_user = relationship("User", back_populates="reports_generated", foreign_keys=[generated_by])
