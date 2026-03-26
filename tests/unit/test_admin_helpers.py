from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError

from app.route import admin
from app.schema.models import RoleEnum, User, UserStatusEnum


pytestmark = pytest.mark.unit


class _RetryDb:
    def __init__(self) -> None:
        self.add_calls = 0
        self.flush_calls = 0
        self.commit_calls = 0
        self.rollback_calls = 0
        self.refresh_calls = 0

    def add(self, _obj):
        self.add_calls += 1

    def flush(self):
        self.flush_calls += 1
        if self.flush_calls == 1:
            raise IntegrityError("insert", {}, Exception("collision"))

    def commit(self):
        self.commit_calls += 1

    def refresh(self, _obj):
        self.refresh_calls += 1

    def rollback(self):
        self.rollback_calls += 1

    def expunge(self, _obj):
        return None


def test_extract_first_nom_prenom_returns_first_parts():
    nom, prenom = admin._extract_first_nom_prenom("DOE SMITH", "Jane Marie")

    assert nom == "DOE"
    assert prenom == "Jane"


def test_create_user_robust_retries_after_collision(monkeypatch):
    monkeypatch.setattr(admin, "build_matricule", lambda *_args, **_kwargs: "STUD1803021")
    monkeypatch.setattr(
        admin,
        "build_ceprea_email",
        lambda *_args, **_kwargs: "jane.doe1@student.ceprea.be",
    )
    user = User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane.doe@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.PENDING,
        date_naissance=date(2002, 3, 18),
    )
    db = _RetryDb()

    created = admin._create_user_robust(
        db=db,
        user=user,
        nom_base="DOE",
        prenom_base="Jane Marie",
        max_tries=3,
    )

    assert created is user
    assert db.flush_calls == 2
    assert db.rollback_calls == 1
    assert user.matricule == "STUD1803021"
    assert user.email == "jane.doe1@student.ceprea.be"
