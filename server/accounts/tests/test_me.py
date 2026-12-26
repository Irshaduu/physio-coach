import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from django.contrib.admin.models import LogEntry
from django.contrib.contenttypes.models import ContentType
from django.db.models import Model

from accounts.models import User
from conftest import Phone, phone_of, problem
from history.models import SessionItem, WorkoutSession
from voice.models import VoiceClip
from workouts.models import ListItem, Workout, WorkoutPhoto

pytestmark = pytest.mark.django_db


def test_only_what_is_sent_changes(signed_in: Phone):
    answer = signed_in.ask("PATCH", "/me", {"language": "ml"}).json()
    assert (answer["name"], answer["language"], answer["daily_goal"]) == ("Asha", "ml", 1)
    answer = signed_in.ask("PATCH", "/me", {"name": " മിനി ", "daily_goal": 3}).json()
    assert (answer["name"], answer["language"], answer["daily_goal"]) == ("മിനി", "ml", 3)


def test_a_name_can_be_taken_away(signed_in: Phone):
    assert signed_in.ask("PATCH", "/me", {"name": ""}).json()["name"] == ""


@pytest.mark.parametrize("wrong", [{"name": "x" * 61}, {"language": "de"}, {"daily_goal": 4}])
def test_bad_input(signed_in: Phone, wrong: dict[str, Any]):
    answer = signed_in.ask("PATCH", "/me", wrong)
    assert (problem(answer), answer.json()["field"]) == ((422, "invalid"), next(iter(wrong)))


def fill(user: User) -> None:
    """Something in every table that belongs to a person."""
    now = datetime(2026, 12, 26, 7, 30, tzinfo=UTC)
    workout = Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    WorkoutPhoto.objects.create(workout=workout, image=b"x")
    VoiceClip.objects.create(workout=workout, part="name", text="Wrist curl", audio=b"x")
    VoiceClip.objects.create(user=user, part="person", text="Asha", audio=b"x")
    ListItem.objects.create(
        user=user, workout=workout, position=1, reps=1, hold_seconds=1, rest_seconds=1
    )
    session = WorkoutSession.objects.create(
        id=uuid.uuid4(),
        user=user,
        started_at=now,
        ended_at=now,
        utc_offset_minutes=0,
        status="finished",
        daily_goal=1,
    )
    SessionItem.objects.create(
        session=session,
        workout=workout,
        position=1,
        name="Wrist curl",
        target_reps=1,
        hold_seconds=1,
        done_reps=1,
    )
    LogEntry.objects.create(
        user=user, content_type=ContentType.objects.get_for_model(User), action_flag=1
    )


def tables_below(model: type[Model]) -> set[type[Model]]:
    """Every table with rows that belong to `model`, however far down. Also ones added later."""
    found: set[type[Model]] = set()
    waiting = [model]
    while waiting:
        for relation in waiting.pop()._meta.related_objects:
            if relation.related_model not in found:
                found.add(relation.related_model)
                waiting.append(relation.related_model)
    return found


def test_deleting_leaves_nothing_in_any_table(user: User, other: User):
    tables = tables_below(User)
    before = {table: table._base_manager.count() for table in tables}
    fill(user)
    for table in tables:
        assert table._base_manager.count() > before[table], f"Add {table.__name__} to fill()"
    phone = phone_of(user)
    assert phone.ask("DELETE", "/me").status_code == 204
    assert {table: table._base_manager.count() for table in tables} == before
    assert list(User.objects.all()) == [other]
    assert phone.ask("PATCH", "/me", {}).status_code == 401
