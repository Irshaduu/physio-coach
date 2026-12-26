import uuid
from datetime import timedelta
from typing import Any

import pytest
from django.utils import timezone

from accounts.models import Counter, User
from conftest import Phone, at_once, phone_of, problem
from workouts.models import Workout

pytestmark = pytest.mark.django_db


def guest(**changes: Any) -> dict[str, Any]:
    return {"id": str(uuid.uuid4()), "secret": "s" * 43, "language": "ml", **changes}


def test_a_new_guest():
    me = guest()
    answer = Phone().ask("POST", "/auth/guest", me)
    assert answer.json() == {
        "me": {
            "id": User.objects.get().pk,
            "username": None,
            "name": "",
            "is_guest": True,
            "is_demo": False,
            "has_google": False,
            "language": "ml",
            "daily_goal": 1,
        },
        "created": True,
    }
    user = User.objects.get()
    assert (str(user.guest_id), user.username) == (me["id"], f"guest-{me['id']}")


def test_repeating_makes_one_account_and_signs_in():
    me = guest()
    for _ in range(3):
        phone = Phone()  # the cookie of the answer before got lost
        assert phone.ask("POST", "/auth/guest", me).status_code == 200
        assert phone.ask("PATCH", "/me", {}).status_code == 200
    assert User.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_three_calls_at_once_make_one_account():
    me = guest()
    answers = at_once(*[lambda: Phone().ask("POST", "/auth/guest", me)] * 3)
    assert [answer.status_code for answer in answers] == [200] * 3
    assert User.objects.count() == 1


def test_the_phone_sends_everything_until_the_server_has_something():
    me = guest()
    assert Phone().ask("POST", "/auth/guest", me).json()["created"]
    assert Phone().ask("POST", "/auth/guest", me).json()["created"]  # the first answer got lost
    Workout.objects.create(id=uuid.uuid4(), owner=User.objects.get(), name="Wrist curl")
    assert not Phone().ask("POST", "/auth/guest", me).json()["created"]


def test_does_this_guest_id_belong_to_who_is_signed_in(user: User):
    """The phone asks this right after signing in. Everybody else still hears "saved"."""
    me = guest()
    User.objects.filter(pk=user.pk).update(guest_id=me["id"])
    answer = phone_of(user).ask("POST", "/auth/guest", me)
    assert (answer.status_code, answer.json()["created"]) == (200, False)
    assert answer.json()["me"]["username"] == "asha"
    stranger = phone_of(User.objects.create_user("biju"))
    for phone in (Phone(), stranger):
        assert problem(phone.ask("POST", "/auth/guest", me)) == (409, "saved")


def test_another_secret_does_not_get_in():
    me = guest()
    Phone().ask("POST", "/auth/guest", me)
    thief = Phone()
    answer = thief.ask("POST", "/auth/guest", {**me, "secret": "x" * 43})
    assert problem(answer) == (409, "saved")
    assert thief.ask("PATCH", "/me", {}).status_code == 401


def test_a_phone_that_lost_its_tables_keeps_its_guest():
    phone = Phone()
    phone.ask("POST", "/auth/guest", guest())
    user = User.objects.get()
    new = guest()
    answer = phone.ask("POST", "/auth/guest", new)
    assert (answer.status_code, answer.json()["created"]) == (200, False)
    assert phone.ask("PATCH", "/me", {}).status_code == 200
    assert Phone().ask("POST", "/auth/guest", new).status_code == 200  # the new secret works
    assert User.objects.get().pk == user.pk
    assert str(User.objects.get().guest_id) == new["id"]


@pytest.mark.django_db(transaction=True)
def test_a_new_id_sent_twice_at_once_keeps_the_guest():
    first = Phone()
    first.ask("POST", "/auth/guest", guest())
    second = Phone()
    second.cookies = first.cookies
    new = guest()
    answers = at_once(
        *[lambda phone=p: phone.ask("POST", "/auth/guest", new) for p in [first, second]]
    )
    assert [answer.status_code for answer in answers] == [200, 200]
    assert User.objects.count() == 1
    assert Phone().ask("POST", "/auth/guest", new).status_code == 200


@pytest.mark.parametrize(
    "wrong", [{"id": "7"}, {"secret": "short"}, {"secret": "s" * 129}, {"language": "de"}]
)
def test_bad_input(wrong: dict[str, str]):
    answer = Phone().ask("POST", "/auth/guest", guest(**wrong))
    assert problem(answer) == (422, "invalid")
    assert answer.json()["field"] == next(iter(wrong))


def test_a_made_up_address_does_not_get_past_the_limit(settings: Any):
    settings.NEW_GUESTS_PER_HOUR = 3

    def new_guest(n: int, last: str = "10.0.0.1") -> Any:
        came_by = f"192.0.2.{n}, {last}"  # the visitor wrote the first, the host's proxy the last
        return Phone().ask("POST", "/auth/guest", guest(), headers={"X-Forwarded-For": came_by})

    answers = [new_guest(n) for n in range(5)]
    assert [answer.status_code for answer in answers] == [200, 200, 200, 429, 429]
    assert problem(answers[-1]) == (429, "too_many")
    assert new_guest(6, last="10.0.0.2").status_code == 200  # somebody else
    Counter.objects.update(ends_at=0)  # the hour is over
    assert new_guest(7).status_code == 200


def test_the_limit_does_not_stop_a_guest_who_comes_back(settings: Any):
    me = guest()
    Phone().ask("POST", "/auth/guest", me)
    settings.NEW_GUESTS_PER_HOUR = 0
    assert Phone().ask("POST", "/auth/guest", me).status_code == 200


def test_asking_never_signs_an_account_out(user: User):
    """The phone asks this after signing in, to learn whether its waiting changes belong to this
    account. "Yes" for another guest would send them to whoever has signed in."""
    known, phone = guest(), phone_of(user)
    Phone().ask("POST", "/auth/guest", known)
    for data in (guest(), known):
        assert problem(phone.ask("POST", "/auth/guest", data)) == (409, "saved")
    assert phone.ask("GET", "/bootstrap").json()["me"]["id"] == user.pk


def test_a_guest_who_comes_back_after_a_year_is_not_cleaned_up():
    me = guest()
    Phone().ask("POST", "/auth/guest", me)
    User.objects.update(last_seen_at=timezone.now() - timedelta(days=366))
    Phone().ask("POST", "/auth/guest", me)
    Phone().ask("POST", "/auth/guest", guest())  # somebody new, so old guests go
    assert User.objects.filter(guest_id=me["id"]).exists()
