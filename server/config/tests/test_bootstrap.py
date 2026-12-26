import uuid
from datetime import UTC, datetime, timedelta

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from accounts.models import User
from conftest import Phone, phone_of
from history.models import SessionItem, WorkoutSession
from workouts.library import library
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
    ready = library()["workouts"]
    fill(other, 2, 2)
    ListItem.objects.create(user=other, workout_id=ready[1]["id"], position=9, **ROW)
    fill(user, 1, 1)
    ListItem.objects.create(user=user, workout_id=ready[0]["id"], position=9, **ROW)
    answer = signed_in.ask("GET", "/bootstrap").json()
    found = {workout["name"]: workout for workout in answer["workouts"]}
    assert set(found) == {"Workout 0", "Quad Sets"}
    assert found["Workout 0"]["photo_url"].endswith("/photo?v=1")
    expected = {**ready[0], "mine": False, "photo_url": ready[0]["static_photo"]}
    del expected["static_photo"]
    assert found["Quad Sets"] == expected
    assert [row["workout_id"] for row in answer["list"]][-1] == ready[0]["id"]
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
    assert len(few) == len(many) <= 10
    assert not any('"image"' in question for question in many)


def test_it_renews_the_year_and_says_who_is_still_here(signed_in: Phone, user: User):
    long_ago = timezone.now() - timedelta(days=300)
    User.objects.filter(pk=user.pk).update(last_seen_at=long_ago)
    answer = signed_in.ask("GET", "/bootstrap")
    assert answer.cookies["sessionid"]["max-age"] == 365 * 24 * 60 * 60
    user.refresh_from_db()
    assert user.last_seen_at > timezone.now() - timedelta(minutes=1)
