from __future__ import annotations

# ============================================================
# Standard library
# ============================================================
import enum
import uuid
from datetime import date, datetime, time, timezone
from decimal import Decimal
from typing import Any, Dict, Optional

# ============================================================
# Third-party libraries
# ============================================================
import sqlalchemy as sa
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Computed,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.dialects.mysql import JSON, LONGTEXT
from sqlalchemy.orm import Mapped, declarative_base, mapped_column, relationship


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
    photo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[RoleEnum] = mapped_column(sa.Enum(RoleEnum, name="role_enum"), nullable=False)
    status: Mapped[UserStatusEnum] = mapped_column(sa.Enum(UserStatusEnum, name="user_status_enum"), nullable=False, default=UserStatusEnum.PENDING)
    date_naissance: Mapped[date] = mapped_column(Date, nullable=False)
    created_at = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)




    # Relations
    student_ues = relationship("StudentUE", back_populates="student")
    teacher_ues = relationship("TeacherUE", back_populates="teacher")
    presences = relationship("Presence", back_populates="student", foreign_keys="Presence.student_matricule")
    reports_generated = relationship("Report", back_populates="generated_by_user", foreign_keys="Report.generated_by")
    messages_received = relationship("Message", back_populates="recipient", foreign_keys="Message.recipient_matricule")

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
    is_distance: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, server_default=sa.text("0"))
    location_nom: Mapped[Optional[str]] = mapped_column(String(100), ForeignKey("locations.nom"), nullable=True)
    location_key: Mapped[str] = mapped_column(String(100), Computed("COALESCE(location_nom, 'DISTANCE')", persisted=True), nullable=False,) # persisted=True => STORED
    session_type: Mapped[SessionTypeEnum] = mapped_column(sa.Enum(SessionTypeEnum, name="session_type_enum"), nullable=False)
    jour: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    duree_heures: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)
    groupe: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "ue_code",
            "jour",
            "location_key",
            "start_time",
            "end_time",
            name="uq_sessions_location_start_end",
        ),
        # Cohérence distanciel
        CheckConstraint(
            "(is_distance = 0) OR (location_nom IS NULL)",
            name="ck_sessions_distance_location_null",
        ),

        # Index de performance
        Index("ix_sessions_ue_jour", "ue_code", "jour"),
        Index("ix_sessions_jour_start", "jour", "start_time"),
        Index("ix_sessions_jour_location", "jour", "location_key"),

    )

    # Relations
    ue = relationship("UE", back_populates="sessions")
    location = relationship("Location", back_populates="sessions")
    presences = relationship("Presence", back_populates="session", cascade="all, delete-orphan")
    session_codes = relationship("SessionCode", back_populates="session", cascade="all, delete-orphan")



# =========================
# TABLE student_ues
# =========================

class StudentUE(Base):
    __tablename__ = "student_ues"

    user_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), primary_key=True)
    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    student = relationship("User", back_populates="student_ues")
    ue = relationship("UE", back_populates="student_ues")

    __table_args__ = (
        Index("ix_student_ues_ue", "ue_code"),
    )



# =========================
# TABLE teacher_ues
# =========================

class TeacherUE(Base):
    __tablename__ = "teacher_ues"

    user_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), primary_key=True)
    ue_code: Mapped[str] = mapped_column(String(20), ForeignKey("ues.code"), primary_key=True)

    # Relations
    teacher = relationship("User", back_populates="teacher_ues")
    ue = relationship("UE", back_populates="teacher_ues")

    __table_args__ = (
        Index("ix_teacher_ues_ue", "ue_code"),
    )


# =========================
# TABLE session_codes
# =========================

class SessionCode(Base):
    __tablename__ = "session_codes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    session_id: Mapped[str] = mapped_column(String(36), ForeignKey("sessions.id"), nullable=False)

    nonce: Mapped[str] = mapped_column(String(255), nullable=False)
    signature: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at = mapped_column(DateTime(timezone=True), nullable=False)
    consumed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa.text("0"))
    consumed_at = mapped_column(DateTime(timezone=True), nullable=True)
    __table_args__ = (
        UniqueConstraint("session_id", "nonce", name="uq_session_codes_session_nonce"),
        Index("ix_session_codes_session", "session_id"),
        Index("ix_session_codes_expires", "expires_at"),
        Index("ix_session_codes_consumed_expires", "consumed", "expires_at"),
    )


    # Relations
    session = relationship("Session", back_populates="session_codes")



# =========================
# TABLE presences
# =========================

class Presence(Base):
    __tablename__ = "presences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    student_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), nullable=False)
    session_id: Mapped[str] = mapped_column(String(36), ForeignKey("sessions.id"), nullable=False)

    status: Mapped[PresenceStatusEnum] = mapped_column(sa.Enum(PresenceStatusEnum, name="presence_status_enum"), nullable=False)
    heures_comptees: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2), nullable=True)
    horodatage = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (
        
        UniqueConstraint("student_matricule", "session_id", name="uq_presences_student_session"),
        Index("ix_presences_session", "session_id"),
        Index("ix_presences_student", "student_matricule"),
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

    presence_id: Mapped[str] = mapped_column(String(36), ForeignKey("presences.id", ondelete="CASCADE"), nullable=False)

    justif_type: Mapped[JustifTypeEnum] = mapped_column(sa.Enum(JustifTypeEnum, name="justif_type_enum"), nullable=False)
    # Stocke le fichier justificatif encodé (ex: data URL/base64)
    fichier_ref: Mapped[str] = mapped_column(LONGTEXT, nullable=False)
    intitule: Mapped[str] = mapped_column(String(255), nullable=False)
    date_depot = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    # Relations
    presence = relationship("Presence", back_populates="justifications")

    __table_args__ = (Index("ix_justif_presence", "presence_id"),)

# =========================
# TABLE reports
# =========================

class Report(Base):
    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    scope: Mapped[str] = mapped_column(String(50), nullable=False)  # 'UE' / 'ETUDIANT' / 'GLOBAL'

    student_matricule: Mapped[Optional[str]] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), nullable=True)
    ue_code: Mapped[Optional[str]] = mapped_column(String(20), ForeignKey("ues.code"), nullable=True)

    periode_debut = mapped_column(DateTime(timezone=True), nullable=False)
    periode_fin = mapped_column(DateTime(timezone=True), nullable=False)


    heures_inscrites: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_suivies: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_excusees_parallele: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_abs_justifiees: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)
    heures_abs_non_justifiees: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2), nullable=True)

    par_type_cm: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    par_type_tp: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    generated_by: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), nullable=False)
    date_generation = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    # Relations
    ue = relationship("UE", back_populates="reports")
    generated_by_user = relationship("User", back_populates="reports_generated", foreign_keys=[generated_by])
    student = relationship("User", foreign_keys=[student_matricule])

    __table_args__ = (
        Index("ix_reports_student", "student_matricule"),
        Index("ix_reports_ue", "ue_code"),
        Index("ix_reports_period", "periode_debut", "periode_fin"),
        Index("ix_reports_generated_by", "generated_by"),
    )


# =========================
# TABLE messages (boîte de réception)
# =========================

class Message(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    recipient_matricule: Mapped[str] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="CASCADE"), nullable=False)
    sender_matricule: Mapped[Optional[str]] = mapped_column(String(30), ForeignKey("users.matricule", ondelete="SET NULL"), nullable=True)

    message_type: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[Optional[Dict[str, Any]]] = mapped_column("metadata", JSON, nullable=True)

    created_at = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    read_at = mapped_column(DateTime(timezone=True), nullable=True)

    recipient = relationship("User", back_populates="messages_received", foreign_keys=[recipient_matricule])
    sender = relationship("User", foreign_keys=[sender_matricule])

    __table_args__ = (
        Index("ix_messages_recipient", "recipient_matricule"),
        Index("ix_messages_created_at", "created_at"),
        Index("ix_messages_read_at", "read_at"),
    )
