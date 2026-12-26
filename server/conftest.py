import json
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from typing import Any

import pytest
from django.db import connection
from django.test import Client

from accounts.models import User


class Phone(Client):
    """Talks to the API as the app does."""

    def ask(self, method: str, path: str, data: object = None, **more: Any) -> Any:
        body = "" if data is None else json.dumps(data)
        return self.generic(method, f"/api{path}", body, "application/json", **more)


def phone_of(user: User) -> Phone:
    phone = Phone()
    phone.force_login(user)
    return phone


def problem(answer: Any) -> tuple[int, str]:
    return answer.status_code, answer.json()["code"]


def at_once(*work: Callable[[], Any]) -> list[Any]:
    """Runs all of it at the same moment. Needs @pytest.mark.django_db(transaction=True)."""
    start = Barrier(len(work))

    def run(one: Callable[[], Any]) -> Any:
        start.wait()
        try:
            return one()
        finally:
            connection.close()

    with ThreadPoolExecutor(len(work)) as pool:
        return [done.result() for done in [pool.submit(run, one) for one in work]]


@pytest.fixture
def user(db: None) -> User:
    return User.objects.create_user("asha", "a long password", first_name="Asha")


@pytest.fixture
def other(db: None) -> User:
    return User.objects.create_user("biju", "another password", first_name="Biju")


@pytest.fixture
def signed_in(user: User) -> Phone:
    return phone_of(user)


@pytest.fixture
def new_id() -> uuid.UUID:
    return uuid.uuid4()


@pytest.fixture
def guest(db: None) -> User:
    guest_id = uuid.uuid4()
    return User.objects.create_user(f"guest-{guest_id}", "s" * 43, guest_id=guest_id, is_guest=True)
