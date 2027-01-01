from collections import defaultdict
from datetime import timedelta
from typing import Any

import pytest
from django.utils import timezone

from accounts import demo
from accounts.demo import TIMES, plan
from accounts.models import User
from conftest import Phone, phone_of, problem
from history.models import WorkoutSession
from workouts.library import workouts_of_set

pytestmark = pytest.mark.django_db


def day_scores(user: User) -> list[int]:
    """As the phone does it for a goal of three: the best of morning, afternoon and evening."""
    days: dict[Any, dict[str, int]] = defaultdict(dict)
    for session in user.workout_sessions.prefetch_related("items"):
        items = session.items.all()
        at = session.started_at + timedelta(minutes=session.utc_offset_minutes)
        part = "morning" if at.hour < 11 else "afternoon" if at.hour < 18 else "evening"
        done, target = sum(i.done_reps for i in items), sum(i.target_reps for i in items)
        days[at.date()][part] = round(100 * done / target)
    return [round(sum(days[day].values()) / 3) for day in sorted(days)]


def test_ten_days_that_climb(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(demo, "plan", lambda _: plan(1))  # not a different climb at every run
    phone = Phone()
    me = phone.ask("POST", "/demo").json()
    assert (me["is_demo"], me["is_guest"], me["daily_goal"]) == (True, False, 3)
    user = User.objects.get()
    scores = day_scores(user)
    assert len(scores) == 10
    assert max(scores[:3]) < 60 < 70 <= min(scores[-4:])
    assert scores[-1] >= 90
    assert WorkoutSession.objects.count() == 29
    assert not WorkoutSession.objects.filter(ended_at__gt=timezone.now()).exists()


@pytest.mark.parametrize("offset", [-480, 330, 780])
def test_the_days_are_those_of_the_visitor(offset: int):
    """In America it is still yesterday when a new day has begun in India."""
    Phone().ask("POST", "/demo", {"utc_offset_minutes": offset})
    here = timedelta(minutes=offset)
    sessions = WorkoutSession.objects.all()
    assert {session.utc_offset_minutes for session in sessions} == {offset}
    started = [session.started_at + here for session in sessions]
    assert {at.time() for at in started} == set(TIMES)
    yesterday = (timezone.now() + here).date() - timedelta(days=1)
    assert max(at.date() for at in started) == yesterday


def test_an_older_phone_does_not_say_where_it_is():
    assert Phone().ask("POST", "/demo").status_code == 200
    assert WorkoutSession.objects.filter(utc_offset_minutes=330).count() == 29


@pytest.mark.parametrize("offset", [-841, 841, "here"])
def test_a_place_that_does_not_exist_is_refused(offset: object):
    assert Phone().ask("POST", "/demo", {"utc_offset_minutes": offset}).status_code == 422
    assert not User.objects.exists()


def test_a_few_exercises_and_not_the_whole_library():
    Phone().ask("POST", "/demo")
    easy = workouts_of_set("knee-easy")
    rows = User.objects.get().list_items.all()
    assert [str(row.workout_id) for row in rows] == [workout["id"] for workout in easy]
    numbers = ("reps", "hold_seconds", "rest_seconds", "both_sides")
    assert list(rows.values(*numbers)) == [workout["suggested"] for workout in easy]
    targets = [(row.workout_id, row.reps * (2 if row.both_sides else 1)) for row in rows]
    for session in WorkoutSession.objects.all():
        assert list(session.items.values_list("workout_id", "target_reps")) == targets


@pytest.mark.parametrize("seed", range(20))
def test_one_session_is_missed_early_and_the_end_is_good(seed: int):
    sessions = plan(seed)
    assert len(sessions) == 10 * len(TIMES) - 1
    assert min(percent for days_ago, _, percent in sessions if days_ago <= 3) >= 70
    assert sum(days_ago >= 7 for days_ago, _, _ in sessions) == 11


def test_asking_again_keeps_the_demo():
    phone = Phone()
    phone.ask("POST", "/demo")
    assert phone.ask("POST", "/demo").status_code == 200
    assert User.objects.count() == 1


def test_a_demo_is_signed_in_for_a_day_and_cannot_be_saved():
    phone = Phone()
    assert phone.ask("POST", "/demo").cookies["sessionid"]["max-age"] == 24 * 60 * 60
    answer = phone.ask("POST", "/auth/save", {"username": "chitra", "password": "seven parrots"})
    assert problem(answer) == (422, "invalid")


def test_the_visitor_gets_a_demo_and_not_somebodys_account(user: User):
    assert phone_of(user).ask("POST", "/demo").json()["is_demo"]
    assert not user.workout_sessions.exists()


def test_demos_and_guests_share_one_limit(settings: Any):
    settings.NEW_GUESTS_PER_HOUR = 1
    data = {"id": "3f0e1f0e-7f0b-4d0e-9a51-0d1b7a5f3c11", "secret": "s" * 43, "language": "en"}
    assert Phone().ask("POST", "/auth/guest", data).status_code == 200
    assert problem(Phone().ask("POST", "/demo")) == (429, "too_many")
