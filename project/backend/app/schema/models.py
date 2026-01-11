from __future__ import annotations

from datetime import datetime, timezone, date, time
from decimal import Decimal
import enum
import uuid
from typing import Optional, Any, Dict

from sqlalchemy import (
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
from sqlalchemy.orm import declarative_base, relationship, Mapped, mapped_column
import sqlalchemy as sa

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

    matricule: Mapped[str] = mapped_column(String(30), primary_key=True)  # PK
    nom: Mapped[str] = mapped_column(String(100), nullable=False)
    prenom: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[RoleEnum] = mapped_column(Enum(RoleEnum), nullable=False)
    status: Mapped[UserStatusEnum] = mapped_column(
        Enum(UserStatusEnum),
        nullable=False,
        default=UserStatusEnum.PENDING,
    )
    date_naissance: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=True)

    # Relations
    sessions_enseignees = relationship(
        "Session",
        back_populates="professeur",
        foreign_keys="Session.prof_matricule",
    )

    student_ues = relationship("StudentUE", back_populates="student")
    teacher_ues = relationship("TeacherUE", back_populates="teacher")

    presences = relationship("Presence", back_populates="student", foreign_keys="Presence.student_matricule")
    reports_generated = relationship("Report", back_populates="generated_by_user", foreign_keys="Report.generated_by")


# =========================
# TABLE ues
# =========================

class UE(Base):
    __tablename__ = "ues"

    code: Mapped[str] = mapped_column(String(20), primary_key=True)  # PK
    nom: Mapped[str] = mapped_column(String(255), nullable=False)
    credits: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    bloc: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    quadri: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    nb_heures_cm: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)
    nb_heures_tp: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)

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

    nom: Mapped[str] = mapped_column(String(100), primary_key=True)  # PK
    type_salle: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    capacite: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    batiment: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Relations
    sessions = relationship("Session", back_populates="location")


# =========================
# TABLE sessions
# =========================

class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), nullable=False)
    prof_matricule: Mapped[Optional[str]] = mapped_column(String(30), ForeignKey("users.matricule"), nullable=True)

    is_distance: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, server_default=sa.text("0"))

    location_nom: Mapped[Optional[str]] = mapped_column(String(100), ForeignKey("locations.nom"), nullable=True)
    session_type: Mapped[SessionTypeEnum] = mapped_column(Enum(SessionTypeEnum), nullable=False)
    jour: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    duree_heures: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)
    groupe: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "ue_code",
            "jour",
            "is_distance",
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

    user_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule"), primary_key=True)
    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    student = relationship("User", back_populates="student_ues")
    ue = relationship("UE", back_populates="student_ues")


# =========================
# TABLE teacher_ues
# =========================

class TeacherUE(Base):
    __tablename__ = "teacher_ues"

    user_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule"), primary_key=True)
    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    teacher = relationship("User", back_populates="teacher_ues")
    ue = relationship("UE", back_populates="teacher_ues")


# =========================
# TABLE session_codes
# =========================

class SessionCode(Base):
    __tablename__ = "session_codes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    session_id: Mapped[str] = mapped_column(String(36), ForeignKey("sessions.id"), nullable=False)
    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), nullable=False)

    nonce: Mapped[str] = mapped_column(String(255), nullable=False)
    signature: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consumed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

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

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    student_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule"), nullable=False)
    session_id: Mapped[str] = mapped_column(String(36), ForeignKey("sessions.id"), nullable=False)

    status: Mapped[PresenceStatusEnum] = mapped_column(Enum(PresenceStatusEnum), nullable=False)
    heures_comptees: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)
    horodatage: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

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

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    presence_id: Mapped[str] = mapped_column(String(36), ForeignKey("presences.id"), nullable=False)

    justif_type: Mapped[JustifTypeEnum] = mapped_column(Enum(JustifTypeEnum), nullable=False)
    fichier_ref: Mapped[str] = mapped_column(String(255), nullable=False)
    intitule: Mapped[str] = mapped_column(String(255), nullable=False)
    date_depot: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    # Relations
    presence = relationship("Presence", back_populates="justifications")


# =========================
# TABLE reports
# =========================

class Report(Base):
    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    scope: Mapped[str] = mapped_column(String(50), nullable=False)  # 'UE' / 'ETUDIANT' / 'GLOBAL'

    student_matricule: Mapped[Optional[str]] = mapped_column(String(30), ForeignKey("users.matricule"), nullable=True)
    ue_code: Mapped[Optional[str]] = mapped_column(String(20), ForeignKey("ues.code"), nullable=True)

    periode_debut: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    periode_fin: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    heures_inscrites: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_suivies: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_excusees_parallele: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_abs_justifiees: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_abs_non_justifiees: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)

    par_type_cm: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    par_type_tp: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    generated_by: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule"), nullable=False)
    date_generation: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    # Relations
    ue = relationship("UE", back_populates="reports")
    generated_by_user = relationship("User", back_populates="reports_generated", foreign_keys=[generated_by])
