from __future__ import annotations

from datetime import timedelta
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.core import security
from tests.fakes import as_session


pytestmark = pytest.mark.unit


class _SessionCodeQuery:
    def __init__(self, session_code):
        self.session_code = session_code

    def filter(self, *args, **kwargs):
        return self

    def first(self):
        return self.session_code


class _FakeDb:
    def __init__(self, session_code):
        self.session_code = session_code

    def query(self, _entity):
        return _SessionCodeQuery(self.session_code)


def test_password_hash_roundtrip():
    password_hash = security.get_password_hash("secret-pass-123")

    assert password_hash != "secret-pass-123"
    assert security.verify_password("secret-pass-123", password_hash) is True
    assert security.verify_password("wrong-pass", password_hash) is False


def test_create_access_token_roundtrip():
    token = security.create_access_token(
        {"sub": "STUD180302", "role": "ETUDIANT"},
        expires_delta=timedelta(minutes=5),
    )

    token_data = security._decode_token(token)

    assert token_data.matricule == "STUD180302"
    assert token_data.role.value == "ETUDIANT"


def test_create_access_token_requires_sub_and_role():
    with pytest.raises(ValueError):
        security.create_access_token({"role": "ETUDIANT"})

    with pytest.raises(ValueError):
        security.create_access_token({"sub": "STUD180302"})


def test_build_alphanumeric_code_truncates_signature():
    code = security.build_alphanumeric_code("nonce-123", "abcdef1234567890")

    assert code == "nonce-123.abcdef123456"


def test_verify_alphanumeric_code_returns_matching_session_code(monkeypatch):
    monkeypatch.setattr(security, "SESSION_CODE_SECRET", "test-secret")
    session_code = SimpleNamespace(
        nonce="nonce-123",
        session_id="session-1",
        ue_code="INFOB318",
        expires_at=security.utcnow() + timedelta(minutes=10),
        consumed=False,
    )
    db = _FakeDb(session_code)
    expected_sig = security.sign_session_code(
        session_code.nonce,
        session_code.session_id,
        session_code.ue_code,
    )

    result = security.verify_alphanumeric_code(f"nonce-123.{expected_sig[:12]}", as_session(db))  # pyright: ignore[reportArgumentType]

    assert result is session_code


def test_verify_alphanumeric_code_rejects_expired_code(monkeypatch):
    monkeypatch.setattr(security, "SESSION_CODE_SECRET", "test-secret")
    session_code = SimpleNamespace(
        nonce="nonce-123",
        session_id="session-1",
        ue_code="INFOB318",
        expires_at=security.utcnow() - timedelta(seconds=1),
        consumed=False,
    )
    db = _FakeDb(session_code)
    expected_sig = security.sign_session_code(
        session_code.nonce,
        session_code.session_id,
        session_code.ue_code,
    )

    with pytest.raises(HTTPException) as exc:
        security.verify_alphanumeric_code(f"nonce-123.{expected_sig[:12]}", as_session(db))  # pyright: ignore[reportArgumentType]

    assert exc.value.status_code == 400
    assert "expir" in exc.value.detail.lower()
