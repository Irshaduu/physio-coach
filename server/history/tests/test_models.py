import uuid
from datetime import UTC, datetime

import pytest
from django.db import IntegrityError

from accounts.models import User
from history.models import SessionItem, WorkoutSession
from workouts.models import Workout

pytestmark = pytest.mark.django_db


def make_session(user: User, **fields: object) -> WorkoutSession:
    start = datetime(2026, 12, 26, 7, 30, tzinfo=UTC)
    return WorkoutSession.objects.create(
        id=uuid.uuid4(),
        user=user,
        **{
            "started_at": start,
            "ended_at": start,
            "utc_offset_minutes": 330,
            "status": "finished",
            "daily_goal": 1,
            **fields,
        },
    )


def test_deleting_a_workout_keeps_what_was_done(user: User):
    workout = Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    SessionItem.objects.create(
        session=make_session(user),
        position=1,
        workout=workout,
        name=workout.name,
        target_reps=20,
        hold_seconds=10,
        done_reps=7,
    )
    workout.delete()
    item = SessionItem.objects.get()
    assert item.workout is None
    assert (item.name, item.done_reps, item.target_reps) == ("Wrist curl", 7, 20)


def test_the_goal_and_the_offset_make_sense(user: User):
    with pytest.raises(IntegrityError):
        make_session(user, daily_goal=0)


def test_no_offset_beyond_a_day(user: User):
    with pytest.raises(IntegrityError):
        make_session(user, utc_offset_minutes=2000)


@pytest.mark.parametrize(("target", "done"), [(0, 0), (101, 0), (100, 101)])
def test_no_more_than_fifty_times_on_each_side(user: User, target: int, done: int):
    with pytest.raises(IntegrityError):
        SessionItem.objects.create(
            session=make_session(user),
            position=1,
            name="Wrist curl",
            target_reps=target,
            hold_seconds=10,
            done_reps=done,
        )
