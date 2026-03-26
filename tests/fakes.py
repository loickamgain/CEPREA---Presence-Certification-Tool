from __future__ import annotations

from typing import Any, cast

from sqlalchemy.orm import Session


_MISSING = object()


class StaticQuery:
    def __init__(
        self,
        *,
        items: list[Any] | None = None,
        first_item: Any = _MISSING,
        scalar_value: Any = _MISSING,
        count_value: Any = _MISSING,
    ) -> None:
        self.items = list(items or [])
        self.first_item = (
            self.items[0] if first_item is _MISSING and self.items else None
        ) if first_item is _MISSING else first_item
        self.scalar_value = scalar_value
        self.count_value = count_value
        self.offset_value = 0
        self.limit_value: int | None = None

    def filter(self, *args, **kwargs):
        return self

    def order_by(self, *args, **kwargs):
        return self

    def join(self, *args, **kwargs):
        return self

    def group_by(self, *args, **kwargs):
        return self

    def offset(self, value: int):
        self.offset_value = value
        return self

    def limit(self, value: int):
        self.limit_value = value
        return self

    def all(self):
        start = max(self.offset_value, 0)
        end = None if self.limit_value is None else start + self.limit_value
        return self.items[start:end]

    def first(self):
        return self.first_item

    def scalar(self):
        if self.scalar_value is not _MISSING:
            return self.scalar_value
        return len(self.items)

    def count(self):
        if self.count_value is not _MISSING:
            return self.count_value
        return len(self.all())


class FakeDb:
    def __init__(
        self,
        *,
        get_map: dict[tuple[Any, Any], Any] | None = None,
        query_map: dict[Any, Any] | None = None,
    ) -> None:
        self.get_map = dict(get_map or {})
        self.query_map = dict(query_map or {})
        self.added: list[Any] = []
        self.deleted: list[Any] = []
        self.commit_calls = 0
        self.refresh_calls = 0
        self.rollback_calls = 0

    def get(self, model: Any, key: Any):
        return self.get_map.get((model, key))

    def query(self, entity: Any):
        value = self.query_map.get(entity)
        if callable(value):
            value = value()
        if value is None:
            return StaticQuery()
        if isinstance(value, list):
            return StaticQuery(items=value)
        return value

    def add(self, obj: Any):
        self.added.append(obj)

    def delete(self, obj: Any):
        self.deleted.append(obj)

    def commit(self):
        self.commit_calls += 1

    def refresh(self, obj: Any):
        self.refresh_calls += 1
        if hasattr(obj, "id") and getattr(obj, "id") is None:
            setattr(obj, "id", f"generated-{self.refresh_calls}")

    def rollback(self):
        self.rollback_calls += 1

    def expunge(self, obj: Any):
        return None


def as_session(db: Any) -> Session:
    return cast(Session, db)
