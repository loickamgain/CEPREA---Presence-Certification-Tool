from __future__ import annotations

from datetime import date

import pytest
from fastapi import HTTPException

from app.route import admin
from app.schema.models import RoleEnum, User, UserStatusEnum
from app.schema.schema import AdminCreateUserRequest, AdminStatusUpdate, AdminUpdateUserRequest
from tests.fakes import FakeDb, as_session


pytestmark = pytest.mark.regression


def _build_admin() -> User:
    return User(
        matricule="ADMIN001",
        nom="ADMIN",
        prenom="Super",
        email="admin@ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ADMIN,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(1990, 1, 1),
    )


def _build_user(role: RoleEnum = RoleEnum.ETUDIANT, status: UserStatusEnum = UserStatusEnum.PENDING) -> User:
    return User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=role,
        status=status,
        date_naissance=date(2002, 3, 18),
    )


async def test_create_user_as_admin_generates_institutional_identifiers(monkeypatch):
    captured: dict[str, User] = {}

    def fake_create_user_robust(*, user, **_kwargs):
        captured["user"] = user
        return user

    monkeypatch.setattr(admin, "_create_user_robust", fake_create_user_robust)
    payload = AdminCreateUserRequest(
        nom="Doe",
        prenom="Jane Marie",
        date_naissance=date(2002, 3, 18),
        role=RoleEnum.ETUDIANT,
        password="strong-pass-123",
    )

    result = await admin.create_user_as_admin(
        payload=payload,
        current_admin=_build_admin(),
        db=as_session(FakeDb()),  # pyright: ignore[reportArgumentType]
    )

    assert result is captured["user"]
    assert result.email.endswith("@student.ceprea.be")
    assert result.matricule.startswith("STUD180302")
    assert result.password_hash != "strong-pass-123"


async def test_update_user_as_admin_rejects_role_change():
    user = _build_user(role=RoleEnum.ETUDIANT)
    db = FakeDb(get_map={(admin.User, "STUD180302"): user})
    payload = AdminUpdateUserRequest(role=RoleEnum.PROFESSEUR)

    with pytest.raises(HTTPException) as exc:
        await admin.update_user_as_admin(
            matricule="stud180302",
            payload=payload,
            current_admin=_build_admin(),
            db=as_session(db),  # pyright: ignore[reportArgumentType]
        )

    assert exc.value.status_code == 400
    assert "immuable" in exc.value.detail.lower()


async def test_update_user_status_sends_welcome_when_activating(monkeypatch):
    user = _build_user(status=UserStatusEnum.PENDING)
    db = FakeDb(get_map={(admin.User, "STUD180302"): user})
    sent = []
    monkeypatch.setattr(admin, "_send_welcome_message", lambda db, user: sent.append(user.matricule))

    result = await admin.update_user_status(
        matricule="STUD180302",
        payload=AdminStatusUpdate(status=UserStatusEnum.ACTIVE),
        current_admin=_build_admin(),
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.status == UserStatusEnum.ACTIVE
    assert db.commit_calls == 1
    assert sent == ["STUD180302"]
