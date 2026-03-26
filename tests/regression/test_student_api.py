from __future__ import annotations

from datetime import date

import pytest

from app.route import student
from app.schema.models import RoleEnum, StudentUE, UE, User, UserStatusEnum
from app.schema.schema import StudentEnrollUERequest, UserSelfUpdate
from tests.fakes import FakeDb, as_session


pytestmark = pytest.mark.regression


def _build_student() -> User:
    return User(
        matricule="STUD170302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2002, 3, 17),
    )


async def test_update_profile_normalizes_names_and_commits():
    current_student = _build_student()
    db = FakeDb()

    result = await student.update_profile(
        payload=UserSelfUpdate(nom=" dé ", prenom="jEaN michel"),
        current_student=current_student,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.nom == "DE"
    assert result.prenom == "Jean Michel"
    assert db.commit_calls == 1


async def test_enroll_in_ue_creates_link_and_notifies(monkeypatch):
    current_student = _build_student()
    ue = UE(code="INFOB318", nom="Projet", credits=5)
    db = FakeDb(get_map={(student.UE, "INFOB318"): ue, (student.StudentUE, ("STUD180302", "INFOB318")): None})
    notifications = []
    monkeypatch.setattr(
        student,
        "_notify_secretariat_student_ue_enroll",
        lambda **kwargs: notifications.append(kwargs["ue_code"]),
    )

    result = await student.enroll_in_ue(
        payload=StudentEnrollUERequest(ue_code="INFOB318"),
        current_student=current_student,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert isinstance(result, StudentUE)
    assert result.ue_code == "INFOB318"
    assert db.commit_calls == 1
    assert notifications == ["INFOB318"]


async def test_unenroll_from_ue_deletes_existing_link():
    current_student = _build_student()
    link = StudentUE(user_matricule=current_student.matricule, ue_code="INFOB318")
    db = FakeDb(get_map={(student.StudentUE, (current_student.matricule, "INFOB318")): link})

    result = await student.unenroll_from_ue(
        ue_code="INFOB318",
        current_student=current_student,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result is None
    assert db.deleted == [link]
    assert db.commit_calls == 1
