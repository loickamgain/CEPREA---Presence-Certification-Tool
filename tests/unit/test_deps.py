from __future__ import annotations

from types import SimpleNamespace
from typing import cast

import pytest
from fastapi import HTTPException

from app.core.deps import get_current_active_user, require_role
from app.schema.models import RoleEnum, User, UserStatusEnum


pytestmark = pytest.mark.unit


async def test_get_current_active_user_rejects_non_active_user():
    user = cast(User, SimpleNamespace(status=UserStatusEnum.PENDING))

    with pytest.raises(HTTPException) as exc:
        await get_current_active_user(user)

    assert exc.value.status_code == 403


async def test_require_role_accepts_allowed_user():
    dependency = require_role(RoleEnum.ETUDIANT, RoleEnum.ADMIN)
    user = cast(User, SimpleNamespace(role=RoleEnum.ADMIN, status=UserStatusEnum.ACTIVE))

    result = await dependency(user)

    assert result is user


async def test_require_role_rejects_forbidden_user():
    dependency = require_role(RoleEnum.ETUDIANT)
    user = cast(User, SimpleNamespace(role=RoleEnum.PROFESSEUR, status=UserStatusEnum.ACTIVE))

    with pytest.raises(HTTPException) as exc:
        await dependency(user)

    assert exc.value.status_code == 403


def test_require_role_requires_at_least_one_role():
    with pytest.raises(ValueError):
        require_role()
