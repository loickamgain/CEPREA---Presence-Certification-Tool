from __future__ import annotations

import hashlib
import hmac
from datetime import date, datetime, time, timezone

import pytest
from fastapi import HTTPException

from app.route import professor
from app.schema.models import Session as SessionModel, SessionTypeEnum
from tests.fakes import as_session


pytestmark = pytest.mark.unit


def test_to_utc_handles_naive_and_aware_datetimes():
    naive = datetime(2026, 3, 12, 9, 0)
    aware = datetime(2026, 3, 12, 9, 0, tzinfo=timezone.utc)

    assert professor.to_utc(naive).tzinfo == timezone.utc
    assert professor.to_utc(aware) == aware


def test_session_duration_handles_overnight_session():
    session = SessionModel(
        ue_code="INFOB318",
        is_distance=False,
        location_nom="A42",
        session_type=SessionTypeEnum.TP,
        jour=date(2026, 3, 12),
        start_time=time(21, 0),
        end_time=time(0, 30),
        duree_heures=None,
    )

    assert professor._session_duration_hours(session) == 3.5


def test_sign_session_code_is_deterministic(monkeypatch):
    monkeypatch.setattr(professor, "SESSION_CODE_SECRET", "test-secret")

    signature = professor._sign_session_code("session-1", "nonce-1")
    expected = hmac.new(
        b"test-secret",
        b"session-1:nonce-1",
        hashlib.sha256,
    ).hexdigest()

    assert signature == expected


def test_ensure_prof_can_access_ue_rejects_unknown_link():
    fake_db = type("FakeDb", (), {"get": staticmethod(lambda *_args, **_kwargs: None)})()

    with pytest.raises(HTTPException) as exc:
        professor._ensure_prof_can_access_ue(
            db=as_session(fake_db),  # pyright: ignore[reportArgumentType]
            prof_matricule="PROF010203",
            ue_code="INFOB318",
        )

    assert exc.value.status_code == 403
