import uuid
from datetime import UTC, datetime
from typing import Any

import pytest

from accounts.models import User
from conftest import Phone, at_once, phone_of
from history.models import WorkoutSession
from workouts.library import workouts_of_set
from workouts.models import ListItem, Workout, WorkoutPhoto

pytestmark = pytest.mark.django_db

SIGN_IN = {"username": "asha", "password": "a long password"}


def own(user: User, name: str) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name=name)


def put(
    user: User, position: int, workout_id: Any, reps: int = 20, *, both_sides: bool = False
) -> None:
    ListItem.objects.create(
        user=user,
        workout_id=workout_id,
        position=position,
        reps=reps,
        hold_seconds=10,
        rest_seconds=5,
        both_sides=both_sides,
    )


@pytest.fixture
def ready() -> list[str]:
    return [workout["id"] for workout in workouts_of_set("knee-surgery")]


@pytest.fixture
def both_with_the_knee_plan(user: User, guest: User, ready: list[str]) -> list[Any]:
    """The rows the account must have afterwards, in order, with their reps."""
    mine, theirs = own(user, "Wrist curl"), own(guest, "Neck turn")
    WorkoutPhoto.objects.create(workout=theirs, image=b"x")
    put(user, 1, mine.id, 7)
    for position, workout_id in enumerate(ready[:5], start=2):
        put(user, position, workout_id, 8)
    put(guest, 1, theirs.id, 9, both_sides=True)
    for position, workout_id in enumerate(ready, start=2):
        put(guest, position, workout_id, 10)
    for person in (user, guest):
        WorkoutSession.objects.create(
            id=uuid.uuid4(),
            user=person,
            started_at=datetime(2026, 12, 26, 7, 30, tzinfo=UTC),
            ended_at=datetime(2026, 12, 26, 7, 50, tzinfo=UTC),
            utc_offset_minutes=330,
            status="finished",
            daily_goal=1,
        )
    return [
        (mine.id, 7),
        *((uuid.UUID(workout_id), 8) for workout_id in ready[:5]),
        (theirs.id, 9),
        *((uuid.UUID(workout_id), 10) for workout_id in ready[5:]),
    ]


def test_everything_of_the_guest_moves(user: User, guest: User, both_with_the_knee_plan: list[Any]):
    guest_id = guest.guest_id
    assert phone_of(guest).ask("POST", "/auth/sign-in", SIGN_IN).status_code == 200
    assert list(user.list_items.values_list("workout_id", "reps")) == both_with_the_knee_plan
    positions = list(user.list_items.values_list("position", flat=True))
    assert len(set(positions)) == len(positions)
    assert user.list_items.get(both_sides=True).workout.name == "Neck turn"
    assert user.workouts.count() == 2
    assert user.workout_sessions.count() == 2
    assert WorkoutPhoto.objects.filter(workout__owner=user).count() == 1
    assert not User.objects.filter(pk=guest.pk).exists()
    # A phone that missed the answer asks as the guest again, and hears "saved".
    data = {"id": str(guest_id), "secret": "s" * 43, "language": "en"}
    assert Phone().ask("POST", "/auth/guest", data).json()["code"] == "saved"


@pytest.mark.django_db(transaction=True)
def test_signing_in_twice_at_once(user: User, guest: User, both_with_the_knee_plan: list[Any]):
    phones = [phone_of(guest), phone_of(guest)]
    answers = at_once(
        lambda: phones[0].ask("POST", "/auth/sign-in", SIGN_IN),
        lambda: phones[1].ask("POST", "/auth/sign-in", SIGN_IN),
    )
    assert [answer.status_code for answer in answers] == [200, 200]
    assert list(user.list_items.values_list("workout_id", "reps")) == both_with_the_knee_plan


def test_a_wrong_password_moves_nothing(
    user: User, guest: User, both_with_the_knee_plan: list[Any]
):
    phone = phone_of(guest)
    assert phone.ask("POST", "/auth/sign-in", {**SIGN_IN, "password": "x"}).status_code == 400
    assert phone.ask("PATCH", "/me", {}).json()["is_guest"]
    assert guest.workouts.count() == 1


def test_the_name_of_the_account_wins(user: User, guest: User):
    User.objects.filter(pk=guest.pk).update(first_name="Guest name")
    answer = phone_of(guest).ask("POST", "/auth/sign-in", SIGN_IN)
    assert answer.json()["name"] == "Asha"


def test_an_account_without_a_name_gets_the_guests(user: User, guest: User):
    User.objects.filter(pk=guest.pk).update(first_name="Guest name")
    User.objects.filter(pk=user.pk).update(first_name="")
    answer = phone_of(guest).ask("POST", "/auth/sign-in", SIGN_IN)
    assert answer.json()["name"] == "Guest name"


def test_nothing_of_a_demo_or_of_another_account_moves(user: User, other: User):
    demo = Phone()
    demo.ask("POST", "/demo")
    own(other, "Neck turn")
    for phone in (demo, phone_of(other)):
        assert phone.ask("POST", "/auth/sign-in", SIGN_IN).json()["username"] == "asha"
    assert not user.workouts.exists()
    assert not user.workout_sessions.exists()
    assert User.objects.count() == 3
