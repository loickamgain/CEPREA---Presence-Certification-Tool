from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.route import secretariat
from app.schema.models import Presence, PresenceStatusEnum, Session as SessionModel, SessionTypeEnum


pytestmark = pytest.mark.unit


def _build_session(session_type: SessionTypeEnum, **overrides) -> SessionModel:
    payload = {
        "ue_code": "INFOB318",
        "is_distance": False,
        "location_nom": "A42",
        "session_type": session_type,
        "jour": date(2026, 3, 12),
        "start_time": time(8, 30),
        "end_time": time(10, 30),
        "duree_heures": Decimal("2.00"),
    }
    payload.update(overrides)
    return SessionModel(**payload)


def test_assert_valid_period_rejects_inverted_range():
    with pytest.raises(HTTPException) as exc:
        secretariat._assert_valid_period(
            datetime(2026, 3, 12, 10, 0),
            datetime(2026, 3, 12, 9, 0),
        )

    assert exc.value.status_code == 400


def test_assert_valid_time_window_rejects_invalid_bounds():
    with pytest.raises(HTTPException) as exc:
        secretariat._assert_valid_time_window(time(12, 0), time(9, 0))

    assert exc.value.status_code == 400


def test_aggregate_presence_hours_splits_by_status():
    presences = [
        Presence(status=PresenceStatusEnum.PRESENT, heures_comptees=Decimal("2.50")),
        Presence(status=PresenceStatusEnum.EXCUSE_PARALLELE, heures_comptees=Decimal("1.00")),
        Presence(status=PresenceStatusEnum.ABSENCE_JUSTIFIEE, heures_comptees=Decimal("0.50")),
        Presence(status=PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE, heures_comptees=Decimal("3.00")),
    ]

    result = secretariat._aggregate_presence_hours(presences)

    assert result == {
        "heures_suivies": 2.5,
        "heures_excusees_parallele": 1.0,
        "heures_abs_justifiees": 0.5,
        "heures_abs_non_justifiees": 3.0,
    }


def test_build_type_breakdown_groups_cm_and_tp_hours():
    sessions = [
        _build_session(SessionTypeEnum.CM, id="cm-1"),
        _build_session(SessionTypeEnum.TP, id="tp-1", duree_heures=Decimal("1.50")),
    ]
    presences = [
        Presence(session_id="cm-1", status=PresenceStatusEnum.PRESENT, heures_comptees=Decimal("2.00")),
        Presence(
            session_id="tp-1",
            status=PresenceStatusEnum.ABSENCE_NON_JUSTIFIEE,
            heures_comptees=Decimal("1.50"),
        ),
    ]

    breakdown = secretariat._build_type_breakdown(sessions, presences)

    assert breakdown["CM"]["heures_inscrites"] == 2.0
    assert breakdown["CM"]["heures_suivies"] == 2.0
    assert breakdown["TP"]["heures_inscrites"] == 1.5
    assert breakdown["TP"]["heures_abs_non_justifiees"] == 1.5


def test_build_simple_text_pdf_returns_valid_pdf_bytes():
    pdf_bytes = secretariat._build_simple_text_pdf(
        title="GLOBAL REPORT",
        lines=["Line 1", "Line 2"],
    )

    assert pdf_bytes.startswith(b"%PDF-1.4")
    assert b"GLOBAL REPORT" in pdf_bytes


def test_build_simple_text_pdf_truncates_excessive_lines():
    pdf_bytes = secretariat._build_simple_text_pdf(
        title="GLOBAL REPORT",
        lines=[f"Line {idx}" for idx in range(60)],
    )

    assert b"truncated" in pdf_bytes
