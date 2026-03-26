from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

import pytest

from app.route import professor
from app.schema.models import RoleEnum, Session as SessionModel, SessionCode, SessionTypeEnum, TeacherUE, UE, User, UserStatusEnum
from app.schema.schema import ProfessorEnrollUERequest, UserSelfUpdate
from tests.fakes import FakeDb, StaticQuery, as_session


pytestmark = pytest.mark.regression


def _build_professor() -> User:
    return User(
        matricule="PROF010203",
        nom="DOE",
        prenom="John",
        email="john@teacher.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.PROFESSEUR,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2003, 2, 1),
    )


def _build_session() -> SessionModel:
    return SessionModel(
        id="session-1",
        ue_code="INFOB318",
        is_distance=False,
        location_nom="A42",
        session_type=SessionTypeEnum.CM,
        jour=date(2026, 3, 20),
        start_time=datetime(2026, 3, 20, 8, 30).time(),
        end_time=datetime(2026, 3, 20, 10, 30).time(),
    )


async def test_update_profile_updates_professor_names_without_attribute_error():
    current_prof = _build_professor()
    db = FakeDb()

    result = await professor.update_profile(
        payload=UserSelfUpdate(nom="dupont", prenom="mARie"),
        current_prof=current_prof,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.nom == "DUPONT"
    assert result.prenom == "Marie"
    assert db.commit_calls == 1


async def test_enroll_in_ue_as_professor_creates_link_and_notifies(monkeypatch):
    current_prof = _build_professor()
    ue = UE(code="INFOB318", nom="Projet", credits=5)
    db = FakeDb(get_map={(professor.UE, "INFOB318"): ue, (professor.TeacherUE, ("PROF010203", "INFOB318")): None})
    notifications = []
    monkeypatch.setattr(
        professor,
        "_notify_secretariat_professor_ue_assign",
        lambda **kwargs: notifications.append(kwargs["ue_code"]),
    )

    result = await professor.enroll_in_ue_as_professor(
        payload=ProfessorEnrollUERequest(ue_code="INFOB318"),
        current_prof=current_prof,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result == {"detail": "Association à l’UE enregistrée."}
    assert any(isinstance(item, TeacherUE) for item in db.added)
    assert notifications == ["INFOB318"]


async def test_generate_session_code_reuses_existing_active_code(monkeypatch):
    current_prof = _build_professor()
    session = _build_session()
    active_sc = SessionCode(
        id="existing-code",
        session_id=session.id,
        nonce="nonce-existing",
        signature="signature",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        consumed=False,
    )
    db = FakeDb(
        get_map={
            (professor.SessionModel, "session-1"): session,
            (professor.TeacherUE, ("PROF010203", "INFOB318")): TeacherUE(
                user_matricule="PROF010203",
                ue_code="INFOB318",
            ),
        },
        query_map={professor.SessionCode: StaticQuery(first_item=active_sc)},
    )

    result = await professor.generate_session_code(
        session_id="session-1",
        validity_minutes=15,
        current_prof=current_prof,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.session_code.id == "existing-code"
    assert result.code_alphanum == "nonce-existing"
    assert db.commit_calls == 0


async def test_generate_session_code_creates_new_code_when_none_active(monkeypatch):
    current_prof = _build_professor()
    session = _build_session()
    db = FakeDb(
        get_map={
            (professor.SessionModel, "session-1"): session,
            (professor.TeacherUE, ("PROF010203", "INFOB318")): TeacherUE(
                user_matricule="PROF010203",
                ue_code="INFOB318",
            ),
        },
        query_map={professor.SessionCode: StaticQuery(first_item=None)},
    )
    monkeypatch.setattr(professor.secrets, "token_urlsafe", lambda _n: "nonce-new")
    monkeypatch.setattr(professor, "_sign_session_code", lambda session_id, nonce: f"sig-{session_id}-{nonce}")

    result = await professor.generate_session_code(
        session_id="session-1",
        validity_minutes=15,
        current_prof=current_prof,
        db=as_session(db),  # pyright: ignore[reportArgumentType]
    )

    assert result.code_alphanum == "nonce-new"
    assert result.session_code.signature == "sig-session-1-nonce-new"
    assert db.commit_calls == 1
    assert any(isinstance(item, SessionCode) for item in db.added)
