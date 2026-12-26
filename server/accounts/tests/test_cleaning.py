import uuid
from datetime import timedelta
from typing import Any

import pytest
from django.contrib.sessions.models import Session
from django.utils import timezone

from accounts.cleaning import AT_ONCE
from accounts.models import Counter, User
from conftest import Phone, at_once, phone_of

pytestmark = pytest.mark.django_db


def person(name: str, days: float, **fields: Any) -> User:
    """Somebody who came and was last seen so many days ago."""
    user = User.objects.create_user(name, **fields)
    long_ago = timezone.now() - timedelta(days=days)
    User.objects.filter(pk=user.pk).update(created_at=long_ago, last_seen_at=long_ago)
    return user


def new_guest() -> int:
    data = {"id": str(uuid.uuid4()), "secret": "s" * 43, "language": "en"}
    status: int = Phone().ask("POST", "/auth/guest", data).status_code
    return status


def test_only_those_past_their_time_go():
    person("old guest", 366, is_guest=True)
    person("old demo", 1.1, is_demo=True)
    person("guest", 364, is_guest=True)
    person("demo", 0.9, is_demo=True)
    person("account", 2000)
    new_guest()
    left = set(User.objects.filter(guest_id=None).values_list("username", flat=True))
    assert left == {"guest", "demo", "account"}


def test_nothing_goes_without_a_new_guest(user: User):
    person("old guest", 366, is_guest=True)
    phone_of(user).ask("PATCH", "/me", {})
    assert User.objects.count() == 2


def test_a_bounded_amount_at_a_time():
    for n in range(AT_ONCE + 5):
        person(f"old {n}", 400, is_guest=True)
    new_guest()
    assert User.objects.filter(username__startswith="old").count() == 5


def test_expired_cookies_and_counts_go_too():
    Session.objects.create(session_key="old", expire_date=timezone.now() - timedelta(days=1))
    Counter.objects.create(key="old", count=1, ends_at=1)
    new_guest()
    assert not Session.objects.filter(session_key="old").exists()
    assert not Counter.objects.filter(key="old").exists()


@pytest.mark.django_db(transaction=True)
def test_several_new_guests_at_once():
    for n in range(10):
        person(f"old {n}", 400, is_guest=True)
    assert at_once(*[new_guest] * 4) == [200] * 4
    assert User.objects.count() == 4
