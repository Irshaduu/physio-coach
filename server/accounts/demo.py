"""The demo: an account for a visitor, with ten days of sample sessions."""

import random
import uuid
from datetime import UTC, datetime, time, timedelta, timezone

from django.db import transaction

from accounts.models import User
from history.models import SessionItem, WorkoutSession
from workouts.library import ReadyMade, workouts_of_set
from workouts.models import ListItem

SET = "knee-easy"  # a list that a visitor can try, and not the whole library
DAILY_GOAL = 3
TIMES = (time(9, 30), time(14, 0), time(19, 45))  # morning, afternoon and evening each count once
INDIA = 330  # minutes ahead of UTC


@transaction.atomic
def make_demo(utc_offset_minutes: int = INDIA) -> User:
    """The ten days end yesterday, by the date where the visitor is."""
    user = User.objects.create_user(f"demo-{uuid.uuid4()}", is_demo=True, daily_goal=DAILY_GOAL)
    workouts = workouts_of_set(SET)
    ListItem.objects.bulk_create(
        ListItem(user=user, workout_id=w["id"], position=position, **w["suggested"])
        for position, w in enumerate(workouts, start=1)
    )
    _add_history(user, workouts, utc_offset_minutes)
    return user


def plan(seed: int) -> list[tuple[int, time, int]]:
    """Sessions as (days ago, time, percent), getting better the way a recovery does.

    A day's score is the average of its three parts, and a missed one counts as zero. So the climb
    is steady, from about 38 % ten days ago to about 96 % yesterday, and only one session is
    missed, in the first, hardest days.
    """
    dice = random.Random(seed)  # noqa: S311 (sample numbers, no secret)
    missed = (dice.randint(7, 10), dice.choice(TIMES))
    sessions = []
    for days_ago in range(10, 0, -1):
        day = 38 + (10 - days_ago) * 6.5 + dice.randint(-4, 4)
        for at in TIMES:
            percent = max(10, min(100, round(day + dice.randint(-4, 4))))
            if (days_ago, at) != missed:
                sessions.append((days_ago, at, percent))
    return sessions


def _add_history(user: User, workouts: list[ReadyMade], utc_offset_minutes: int) -> None:
    """Today stays empty, so the visitor's own first session is today's."""
    zone = timezone(timedelta(minutes=utc_offset_minutes))
    today = datetime.now(UTC).astimezone(zone).date()
    numbers = [w["suggested"] for w in workouts]
    targets = [each["reps"] * (2 if each["both_sides"] else 1) for each in numbers]
    sessions, items = [], []
    for days_ago, at, percent in plan(user.pk):
        started_at = datetime.combine(today - timedelta(days=days_ago), at, zone)
        session = WorkoutSession(
            id=uuid.uuid4(),
            user=user,
            started_at=started_at,
            utc_offset_minutes=utc_offset_minutes,
            ended_at=started_at + timedelta(minutes=3 + round(percent / 4)),
            status="finished" if percent >= 90 else "stopped",
            daily_goal=DAILY_GOAL,
        )
        sessions.append(session)
        left = round(sum(targets) * percent / 100)
        for position, (w, target) in enumerate(zip(workouts, targets, strict=True), start=1):
            done = min(target, left)
            left -= done
            items.append(
                SessionItem(
                    session=session,
                    position=position,
                    workout_id=w["id"],
                    name=w["name"],
                    target_reps=target,
                    hold_seconds=w["suggested"]["hold_seconds"],
                    done_reps=done,
                )
            )
    WorkoutSession.objects.bulk_create(sessions)
    SessionItem.objects.bulk_create(items)
