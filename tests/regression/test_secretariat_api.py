from __future__ import annotations

from datetime import date, time

import pytest
from fastapi import HTTPException

from app.route import secretariat
from app.schema.models import Location, RoleEnum, StudentUE, TeacherUE, UE, User, UserStatusEnum
from app.schema.schema import SessionCreate, StudentUECreate, TeacherUECreate
from tests.fakes import FakeDb, as_session


pytestmark = pytest.mark.regression


def _build_secretariat() -> User:
    return User(
        matricule="SECR010203",
        nom="ADMIN",
        prenom="Secre",
        email="sec@secretariat.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.SECRETARIAT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(1995, 1, 1),
    )


async def test_enroll_student_ue_creates_link_and_notifies(monkeypatch):
    current_sec = _build_secretariat()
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
    ue = UE(code="INFOB318", nom="Projet", credits=5)
    db = FakeDb(
        get_map={
            (secretariat.User, "STUD180302"): student_user,
            (secretariat.UE, "INFOB318"): ue,
            (secretariat.StudentUE, ("STUD180302", "INFOB318")): None,
        }
    )
    notifications = []
    monkeypatch.setattr(
        secretariat,
        "_notify_secretariat_student_ue_assign",
        lambda **kwargs: notifications.append(kwargs["ue_code"]),
    )

    result = await secretariat.enroll_student_ue(
        payload=StudentUECreate(user_matricule="STUD180302", ue_code="INFOB318"),
        current_sec=current_sec,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert isinstance(result, StudentUE)
    assert db.commit_calls == 1
    assert notifications == ["INFOB318"]


async def test_assign_teacher_ue_rejects_wrong_role():
    current_sec = _build_secretariat()
    wrong_user = User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2002, 3, 18),
    )
    db = FakeDb(get_map={(secretariat.User, "STUD180302"): wrong_user})

    with pytest.raises(HTTPException) as exc:
        await secretariat.assign_teacher_ue(
            payload=TeacherUECreate(user_matricule="STUD180302", ue_code="INFOB318"),
            current_sec=current_sec,
            db=as_session(db),  # pyright: ignore[reportArgumentType]
        )

    assert exc.value.status_code == 404


async def test_create_session_requires_location_for_non_distance():
    current_sec = _build_secretariat()
    ue = UE(code="INFOB318", nom="Projet", credits=5)
    db = FakeDb(get_map={(secretariat.UE, "INFOB318"): ue})

    with pytest.raises(HTTPException) as exc:
        await secretariat.create_session(
            payload=SessionCreate(
                ue_code="INFOB318",
                is_distance=False,
                location_nom=None,
                session_type=secretariat.SessionTypeEnum.CM,
                jour=date(2026, 3, 20),
                start_time=time(8, 30),
                end_time=time(10, 30),
            ),
            current_sec=current_sec,
            db=as_session(db),  # pyright: ignore[reportArgumentType]
        )

    assert exc.value.status_code == 400
    assert "location_nom" in exc.value.detail


async def test_create_session_distance_forces_null_location():
    current_sec = _build_secretariat()
    ue = UE(code="INFOB318", nom="Projet", credits=5)
    db = FakeDb(get_map={(secretariat.UE, "INFOB318"): ue, (secretariat.Location, "A42"): Location(nom="A42")})

    result = await secretariat.create_session(
        payload=SessionCreate(
            ue_code="INFOB318",
            is_distance=True,
            location_nom="A42",
            session_type=secretariat.SessionTypeEnum.CM,
            jour=date(2026, 3, 20),
            start_time=time(8, 30),
            end_time=time(10, 30),
        ),
        current_sec=current_sec,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.location_nom is None
    assert db.commit_calls == 1
