import json
import socket
import uuid
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Thread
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


def quiet(phone: Phone) -> Phone:
    """An error in the server becomes the answer the phone gets, not an error in the test."""
    phone.raise_request_exception = False
    return phone


@pytest.fixture(scope="session", autouse=True)
def no_network() -> Iterator[None]:
    """A real call to somebody's server fails. PostgreSQL's own library does not come by here."""

    def refuse(*_: Any, **__: Any) -> None:
        raise OSError("Tests do not use the network")

    with pytest.MonkeyPatch.context() as patch:
        for name in ("connect", "connect_ex"):
            patch.setattr(socket.socket, name, refuse)
        patch.setattr(socket, "getaddrinfo", refuse)
        yield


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


@pytest.fixture
def just_before(
    transactional_db: None, monkeypatch: pytest.MonkeyPatch
) -> Iterator[Callable[..., None]]:
    """`just_before(place, name, other)`: another request arrives the first time `place.name` is
    called. If it has to wait for the first request, that one goes on after a second."""
    started: list[Thread] = []

    def set_up(place: Any, name: str, other: Callable[[], Any]) -> None:
        original = getattr(place, name)

        def request() -> None:
            try:
                other()
            finally:
                connection.close()

        def call(*args: Any, **more: Any) -> Any:
            if not started:
                started.append(Thread(target=request))
                started[0].start()
                started[0].join(timeout=1)
            return original(*args, **more)

        monkeypatch.setattr(place, name, call)

    yield set_up
    for thread in started:
        thread.join()
