from __future__ import annotations

from datetime import date, datetime, time, timezone
from decimal import Decimal
from typing import Generator

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.route import student
from app.schema.models import (
    Presence,
    PresenceStatusEnum,
    RoleEnum,
    Session as SessionModel,
    SessionTypeEnum,
    User,
    UserStatusEnum,
)


pytestmark = pytest.mark.unit


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    engine = create_engine("sqlite:///:memory:")
    session = Session(bind=engine)
    try:
        yield session
    finally:
        session.close()


def _build_session(**overrides) -> SessionModel:
    payload = {
        "ue_code": "INFOB318",
        "is_distance": False,
        "location_nom": "A42",
        "session_type": SessionTypeEnum.CM,
        "jour": date(2026, 3, 12),
        "start_time": time(8, 30),
        "end_time": time(10, 30),
        "duree_heures": None,
    }
    payload.update(overrides)
    return SessionModel(**payload)


def test_session_duration_prefers_explicit_duration():
    session = _build_session(duree_heures=Decimal("3.50"))

    assert student._session_duration_hours(session) == 3.5


def test_session_duration_handles_overnight_session():
    session = _build_session(start_time=time(22, 0), end_time=time(1, 30))

    assert student._session_duration_hours(session) == 3.5


def test_academic_year_start_uses_previous_year_before_september():
    assert student._academic_year_start(datetime(2026, 2, 15, tzinfo=timezone.utc)) == datetime(
        2025, 9, 1, tzinfo=timezone.utc
    )
    assert student._academic_year_start(datetime(2026, 10, 1, tzinfo=timezone.utc)) == datetime(
        2026, 9, 1, tzinfo=timezone.utc
    )


def test_justification_window_accepts_submission_within_deadline(db_session, monkeypatch):
    presence = Presence(
        student_matricule="STUD180302",
        session_id="session-1",
        status=PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE,
        horodatage=datetime(2026, 3, 1, 10, 0, tzinfo=timezone.utc),
    )
    student_user = User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2002, 3, 18),
    )
    monkeypatch.setattr(
        student,
        "_find_absence_notification_created_at",
        lambda **kwargs: datetime(2026, 3, 2, 12, 0, tzinfo=timezone.utc),
    )

    student._assert_justification_window_open(
        db=db_session,
        student=student_user,
        presence=presence,
        now=datetime(2026, 3, 8, 11, 59, tzinfo=timezone.utc),
    )


def test_justification_window_rejects_submission_after_deadline(db_session, monkeypatch):
    presence = Presence(
        student_matricule="STUD180302",
        session_id="session-1",
        status=PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE,
        horodatage=datetime(2026, 3, 1, 10, 0, tzinfo=timezone.utc),
    )
    student_user = User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2002, 3, 18),
    )
    monkeypatch.setattr(
        student,
        "_find_absence_notification_created_at",
        lambda **kwargs: datetime(2026, 3, 2, 12, 0, tzinfo=timezone.utc),
    )

    with pytest.raises(HTTPException) as exc:
        student._assert_justification_window_open(
            db=db_session,
            student=student_user,
            presence=presence,
            now=datetime(2026, 3, 9, 12, 1, tzinfo=timezone.utc),
        )

    assert exc.value.status_code == 400
    assert "delai" in exc.value.detail.lower() or "délai" in exc.value.detail.lower()
