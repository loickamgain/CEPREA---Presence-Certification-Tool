from __future__ import annotations

from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.security import get_password_hash
from app.database.database import get_db
from app.route.auth import router as auth_router
from app.schema.models import RoleEnum, User, UserStatusEnum


pytestmark = pytest.mark.regression


class _AuthQuery:
    def __init__(self, user):
        self.user = user

    def filter(self, *args, **kwargs):
        return self

    def first(self):
        return self.user


class _FakeAuthDb:
    def __init__(self, user):
        self.user = user

    def query(self, _entity):
        return _AuthQuery(self.user)


def _build_auth_app(fake_db) -> FastAPI:
    app = FastAPI()
    app.include_router(auth_router, prefix="/auth")
    app.dependency_overrides[get_db] = lambda: fake_db
    return app


def test_login_returns_token_and_dashboard_path_for_professor():
    user = User(
        matricule="PROF010203",
        nom="DOE",
        prenom="John",
        email="john@teacher.ceprea.be",
        password_hash=get_password_hash("strong-pass-123"),
        role=RoleEnum.PROFESSEUR,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2003, 2, 1),
    )
    client = TestClient(_build_auth_app(_FakeAuthDb(user)))

    response = client.post(
        "/auth/login",
        data={"username": "john@teacher.ceprea.be", "password": "strong-pass-123"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["role"] == "PROFESSEUR"
    assert payload["dashboard_path"] == "/professor"
    assert payload["access_token"]


def test_login_rejects_suspended_account_even_with_valid_password():
    user = User(
        matricule="PROF010203",
        nom="DOE",
        prenom="John",
        email="john@teacher.ceprea.be",
        password_hash=get_password_hash("strong-pass-123"),
        role=RoleEnum.PROFESSEUR,
        status=UserStatusEnum.SUSPENDED,
        date_naissance=date(2003, 2, 1),
    )
    client = TestClient(_build_auth_app(_FakeAuthDb(user)))

    response = client.post(
        "/auth/login",
        data={"username": "john@teacher.ceprea.be", "password": "strong-pass-123"},
    )

    assert response.status_code == 403
    assert "suspended" in response.json()["detail"].lower()
