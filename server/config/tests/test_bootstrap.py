import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from django.contrib.sessions.models import Session
from django.db import OperationalError, connection, transaction
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

import config.bootstrap
from accounts.models import User
from conftest import Phone, phone_of, problem, quiet
from history.models import SessionItem, WorkoutSession
from workouts.library import workouts_of_set
from workouts.models import ListItem, Workout, WorkoutPhoto

pytestmark = pytest.mark.django_db

ROW = {"reps": 20, "hold_seconds": 10, "rest_seconds": 5}


def fill(user: User, workouts: int, sessions: int) -> None:
    mine = Workout.objects.bulk_create(
        Workout(id=uuid.uuid4(), owner=user, name=f"Workout {n}") for n in range(workouts)
    )
    WorkoutPhoto.objects.bulk_create(WorkoutPhoto(workout=w, image=b"a picture") for w in mine)
    ListItem.objects.bulk_create(
        ListItem(user=user, workout=w, position=n, **ROW) for n, w in enumerate(mine)
    )
    start = datetime(2026, 1, 1, tzinfo=UTC)
    done = WorkoutSession.objects.bulk_create(
        WorkoutSession(
            id=uuid.uuid4(),
            user=user,
            started_at=start + timedelta(hours=n),
            ended_at=start + timedelta(hours=n),
            utc_offset_minutes=0,
            status="finished",
            daily_goal=1,
        )
        for n in range(sessions)
    )
    SessionItem.objects.bulk_create(
        SessionItem(
            session=s, position=p, name="x", target_reps=20, hold_seconds=10, done_reps=9 + p
        )
        for s in done
        for p in (1, 2)
    )


def test_a_new_person_gets_empty_lists(signed_in: Phone):
    answer = signed_in.ask("GET", "/bootstrap").json()
    assert answer["me"]["username"] == "asha"
    assert (answer["workouts"], answer["list"], answer["sessions"]) == ([], [], [])


def test_only_mine_and_what_is_in_my_list(signed_in: Phone, user: User, other: User):
    quad_set, heel_slide, *_ = workouts_of_set("knee-easy")
    fill(other, 2, 2)
    ListItem.objects.create(user=other, workout_id=heel_slide["id"], position=9, **ROW)
    fill(user, 1, 1)
    ListItem.objects.create(
        user=user, workout_id=quad_set["id"], position=9, both_sides=True, **ROW
    )
    answer = signed_in.ask("GET", "/bootstrap").json()
    found = {workout["name"]: workout for workout in answer["workouts"]}
    assert set(found) == {"Workout 0", "Press your knee down"}
    assert found["Workout 0"]["photo_url"].endswith("/photo?v=1")
    assert found["Press your knee down"] == {
        "id": quad_set["id"],
        "mine": False,
        "name": "Press your knee down",
        "description": quad_set["description"],
        "body_part": "knee",
        "photo_url": "/library/quad-set.svg",
        "suggested": {"reps": 10, "hold_seconds": 5, "rest_seconds": 3, "both_sides": True},
    }
    assert answer["list"][-1] == {"workout_id": quad_set["id"], "both_sides": True, **ROW}
    assert [(s["done"], s["target"]) for s in answer["sessions"]] == [(21, 40)]


def test_the_same_few_questions_however_much_there_is(user: User, other: User):
    def questions(person: User) -> list[str]:
        phone = phone_of(person)
        with CaptureQueriesContext(connection) as asked:
            answer = phone.ask("GET", "/bootstrap")
        assert answer.status_code == 200
        return [query["sql"] for query in asked.captured_queries]

    fill(user, 1, 1)
    fill(other, 100, 2000)
    few, many = questions(user), questions(other)
    assert len(few) == len(many) <= 11
    assert not any('"image"' in question for question in many)


def test_it_renews_the_year_and_says_who_is_still_here(signed_in: Phone, user: User):
    long_ago = timezone.now() - timedelta(days=300)
    User.objects.filter(pk=user.pk).update(last_seen_at=long_ago)
    Session.objects.update(expire_date=timezone.now() + timedelta(days=2))
    answer = signed_in.ask("GET", "/bootstrap")
    assert answer.cookies["sessionid"]["max-age"] == 365 * 24 * 60 * 60
    assert Session.objects.get().expire_date > timezone.now() + timedelta(days=364)
    user.refresh_from_db()
    assert user.last_seen_at > timezone.now() - timedelta(minutes=1)


def test_the_renewed_cookie_is_like_the_first_one(settings: Any):
    settings.SESSION_COOKIE_SECURE = True  # as on the host
    phone = Phone()
    guest = {"id": str(uuid.uuid4()), "secret": "s" * 43, "language": "en"}
    first = phone.ask("POST", "/auth/guest", guest).cookies["sessionid"]
    renewed = phone.ask("GET", "/bootstrap").cookies["sessionid"]
    assert renewed.value == first.value
    assert {**renewed, "expires": ""} == {**first, "expires": ""}


@pytest.mark.parametrize(
    ("address", "data"),
    [
        ("/auth/guest", {"id": str(uuid.uuid4()), "secret": "s" * 43, "language": "en"}),
        ("/auth/save", {"username": "meera", "password": "a long password"}),
    ],
)
def test_a_new_password_in_the_middle_of_it_signs_nobody_out(
    just_before: Callable[..., None], guest: User, address: str, data: dict[str, str]
):
    """A phone that has waited too long gives up and asks the next thing. The server does both."""
    phone, next_thing = phone_of(guest), Phone()
    next_thing.cookies = phone.cookies
    # The server knows by now who asks, and has not begun to write.
    just_before(transaction.Atomic, "__enter__", lambda: next_thing.ask("POST", address, data))
    assert phone.ask("GET", "/bootstrap").status_code == 200
    guest.refresh_from_db()
    assert guest.check_password(data.get("secret") or data["password"])
    assert phone.ask("GET", "/bootstrap").status_code == 200


def test_bootstrap_never_says_that_a_guest_has_nothing(
    just_before: Callable[..., None], user: User, guest: User
):
    """The phone would believe it, and empty itself."""
    Workout.objects.create(id=uuid.uuid4(), owner=guest, name="Heel slide")
    phone, other_tab = phone_of(guest), phone_of(guest)
    account = {"username": "asha", "password": "a long password"}
    just_before(config.bootstrap, "me", lambda: other_tab.ask("POST", "/auth/sign-in", account))
    answer = phone.ask("GET", "/bootstrap")
    assert answer.status_code == 401 or len(answer.json()["workouts"]) == 1


def test_what_is_private_stays_out_of_every_store(signed_in: Phone):
    assert "no-store" in signed_in.ask("GET", "/bootstrap").headers.get("Cache-Control", "")


def test_without_the_database_the_answer_is_still_a_problem(
    monkeypatch: pytest.MonkeyPatch, signed_in: Phone
):
    def down(*args: Any, **more: Any) -> None:
        raise OperationalError("connection failed")

    monkeypatch.setattr(config.bootstrap, "totals", down)
    answer = quiet(signed_in).ask("GET", "/bootstrap")
    assert problem(answer) == (500, "server_error")
