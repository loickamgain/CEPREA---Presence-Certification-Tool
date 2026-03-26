from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Optional

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.deps import get_current_active_user
from app.database.database import get_db
from app.route.messages import router as messages_router
from app.schema.models import Message, RoleEnum, User, UserStatusEnum


pytestmark = pytest.mark.regression


class _MessagesQuery:
    def __init__(self, db: "_FakeMessagesDb"):
        self.db = db
        self.unread_only = False
        self.limit_value: Optional[int] = None
        self.offset_value: Optional[int] = None

    def filter(self, *args, **kwargs):
        if any("read_at" in str(arg) for arg in args):
            self.unread_only = True
        return self

    def order_by(self, *args, **kwargs):
        return self

    def offset(self, value):
        self.offset_value = value
        return self

    def limit(self, value):
        self.limit_value = value
        return self

    def all(self):
        items = [msg for msg in self.db.messages if not self.unread_only or msg.read_at is None]
        start = self.offset_value or 0
        end = start + (self.limit_value or len(items))
        return items[start:end]

    def count(self):
        return sum(1 for msg in self.db.messages if msg.read_at is None)


class _FakeMessagesDb:
    def __init__(self, messages: list[Message]):
        self.messages = messages
        self.last_query: Optional[_MessagesQuery] = None
        self.commit_calls = 0

    def query(self, _entity):
        self.last_query = _MessagesQuery(self)
        return self.last_query

    def get(self, _entity, message_id):
        for message in self.messages:
            if message.id == message_id:
                return message
        return None

    def commit(self):
        self.commit_calls += 1

    def refresh(self, _instance):
        return None


@pytest.fixture
def current_user() -> User:
    return User(
        matricule="STUD180302",
        nom="DOE",
        prenom="Jane",
        email="jane@student.ceprea.be",
        password_hash="hashed",
        role=RoleEnum.ETUDIANT,
        status=UserStatusEnum.ACTIVE,
        date_naissance=date(2002, 3, 18),
    )


def _build_app(fake_db, current_user: User) -> FastAPI:
    app = FastAPI()
    app.include_router(messages_router, prefix="/messages")
    app.dependency_overrides[get_current_active_user] = lambda: current_user
    app.dependency_overrides[get_db] = lambda: fake_db
    return app


def test_list_messages_only_returns_unread_and_clamps_pagination(current_user):
    messages = [
        Message(
            id="msg-1",
            recipient_matricule=current_user.matricule,
            message_type="INFO",
            title="Unread",
            body="Message unread",
            created_at=datetime(2026, 3, 12, 9, 0, tzinfo=timezone.utc),
        ),
        Message(
            id="msg-2",
            recipient_matricule=current_user.matricule,
            message_type="INFO",
            title="Read",
            body="Message read",
            created_at=datetime(2026, 3, 12, 8, 0, tzinfo=timezone.utc),
            read_at=datetime(2026, 3, 12, 8, 30, tzinfo=timezone.utc),
        ),
    ]
    fake_db = _FakeMessagesDb(messages)
    client = TestClient(_build_app(fake_db, current_user))

    response = client.get("/messages", params={"unread_only": "true", "limit": 500, "offset": -7})

    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == ["msg-1"]
    assert fake_db.last_query is not None
    assert fake_db.last_query.limit_value == 100
    assert fake_db.last_query.offset_value == 0


def test_mark_message_read_updates_timestamp(current_user):
    message = Message(
        id="msg-1",
        recipient_matricule=current_user.matricule,
        message_type="INFO",
        title="Unread",
        body="Message unread",
        created_at=datetime(2026, 3, 12, 9, 0, tzinfo=timezone.utc),
    )
    fake_db = _FakeMessagesDb([message])
    client = TestClient(_build_app(fake_db, current_user))

    response = client.post("/messages/msg-1/read")

    assert response.status_code == 200
    assert response.json()["id"] == "msg-1"
    assert response.json()["read_at"] is not None
    assert fake_db.commit_calls == 1
