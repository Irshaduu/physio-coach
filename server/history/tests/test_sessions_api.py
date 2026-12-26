import uuid
from collections.abc import Callable
from typing import Any

import pytest

from accounts.models import User
from conftest import Phone, at_once, phone_of, problem, quiet
from history.models import SessionItem, WorkoutSession
from workouts.library import library
from workouts.models import Workout

pytestmark = pytest.mark.django_db


def item(workout_id: Any = None, name: str = "Wrist curl", **changes: Any) -> dict[str, Any]:
    numbers = {"target_reps": 20, "hold_seconds": 10, "done_reps": 15}
    return {"workout_id": workout_id and str(workout_id), "name": name, **numbers, **changes}


def session(*items: dict[str, Any], **changes: Any) -> dict[str, Any]:
    return {
        "started_at": "2026-12-26T07:30:00.123Z",
        "utc_offset_minutes": 330,
        "ended_at": "2026-12-26T07:52:00Z",
        "status": "stopped",
        "daily_goal": 2,
        "items": list(items) or [item()],
        **changes,
    }


def send(phone: Phone, session_id: Any, data: dict[str, Any]) -> Any:
    return phone.ask("PUT", f"/sessions/{session_id}", data)


@pytest.fixture
def workout(user: User) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")


def test_sent_nine_times_and_never_changed(signed_in: Phone, new_id: uuid.UUID, workout: Workout):
    ready = library()["workouts"][0]["id"]
    first = session(item(workout.pk), item(ready, "Quad Sets", done_reps=0))
    expected = {
        "id": str(new_id),
        "started_at": "2026-12-26T07:30:00.123Z",
        "utc_offset_minutes": 330,
        "status": "stopped",
        "daily_goal": 2,
        "done": 15,
        "target": 40,
    }
    for _ in range(8):
        assert send(signed_in, new_id, first).json() == expected
    changed = session(item(done_reps=20), status="finished", daily_goal=3)
    assert send(signed_in, new_id, changed).json() == expected
    assert WorkoutSession.objects.count() == 1
    links = list(SessionItem.objects.values_list("workout_id", flat=True))
    assert links == [workout.pk, uuid.UUID(ready)]


@pytest.mark.django_db(transaction=True)
def test_sent_three_times_at_once(user: User, new_id: uuid.UUID):
    phones = [phone_of(user) for _ in range(3)]
    answers = at_once(*[lambda phone=phone: send(phone, new_id, session()) for phone in phones])
    assert [answer.status_code for answer in answers] == [200] * 3
    assert SessionItem.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_two_people_with_the_same_id_at_once(user: User, other: User, new_id: uuid.UUID):
    phones = [phone_of(user), phone_of(other)]
    answers = at_once(*[lambda phone=phone: send(phone, new_id, session()) for phone in phones])
    assert sorted(answer.status_code for answer in answers) == [200, 404]


def test_changing_or_deleting_a_workout_changes_no_old_session(
    signed_in: Phone, new_id: uuid.UUID, workout: Workout
):
    send(signed_in, new_id, session(item(workout.pk)))
    before = signed_in.ask("GET", "/bootstrap").json()["sessions"]
    signed_in.ask("PUT", f"/workouts/{workout.pk}", {"name": "Neck turn"})
    assert SessionItem.objects.get().name == "Wrist curl"
    signed_in.ask("DELETE", f"/workouts/{workout.pk}")
    stored = SessionItem.objects.get()
    assert (stored.name, stored.workout_id, stored.done_reps) == ("Wrist curl", None, 15)
    assert signed_in.ask("GET", "/bootstrap").json()["sessions"] == before


def test_an_unknown_workout_keeps_its_name(signed_in: Phone, new_id: uuid.UUID, other: User):
    theirs = Workout.objects.create(id=uuid.uuid4(), owner=other, name="Secret")
    data = session(item(uuid.uuid4(), "Gone"), item(theirs.pk, "Theirs"), item(None, "None"))
    assert send(signed_in, new_id, data).status_code == 200
    assert [stored.name for stored in SessionItem.objects.all()] == ["Gone", "Theirs", "None"]
    assert not SessionItem.objects.exclude(workout=None).exists()


def test_fifty_times_on_each_side(signed_in: Phone, new_id: uuid.UUID):
    data = session(item(target_reps=100, done_reps=100), item(target_reps=100, done_reps=51))
    answer = send(signed_in, new_id, data).json()
    assert (answer["done"], answer["target"]) == (151, 200)


def test_somebody_elses_session(signed_in: Phone, new_id: uuid.UUID, other: User):
    send(phone_of(other), new_id, session())
    assert problem(send(signed_in, new_id, session())) == (404, "not_found")


@pytest.mark.parametrize(
    "wrong",
    [
        {"items": []},
        {"items": [item()] * 301},
        {"items": [item(name=" ")]},
        {"items": [item(done_reps=-1)]},
        {"items": [item(done_reps=101)]},
        {"items": [item(target_reps=0)]},
        {"items": [item(target_reps=101)]},
        {"started_at": "yesterday"},
        {"started_at": "2026-12-26T07:30:00"},
        {"started_at": "0001-01-01T00:00:00+14:00"},
        {"ended_at": "9999-12-31T23:59:59-14:00"},
        {"utc_offset_minutes": 841},
        {"status": "running"},
        {"daily_goal": 0},
    ],
)
def test_bad_input(signed_in: Phone, new_id: uuid.UUID, wrong: dict[str, Any]):
    answer = send(signed_in, new_id, session(**wrong))
    assert problem(answer) == (422, "invalid")
    assert answer.json()["field"].startswith(next(iter(wrong)))


def test_a_phone_whose_clock_is_wrong_loses_nothing(signed_in: Phone, new_id: uuid.UUID):
    data = session(started_at="2031-01-01T00:00:00Z", ended_at="1970-01-01T00:00:00Z")
    assert send(signed_in, new_id, data).status_code == 200


def test_too_large(signed_in: Phone, new_id: uuid.UUID):
    data = session(*[item(name="x" * 3000)] * 100)
    assert problem(send(signed_in, new_id, data)) == (413, "too_large")


def test_a_session_is_kept_when_its_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, workout: Workout
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    just_before(
        SessionItem.objects, "bulk_create", lambda: tablet.ask("DELETE", f"/workouts/{workout.pk}")
    )
    answer = send(phone, uuid.uuid4(), session(item(workout.pk)))
    assert answer.status_code == 200  # 404 tells the phone to give the session up
