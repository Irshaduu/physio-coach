"""Reading and writing somebody's sessions."""

import uuid

from django.db import IntegrityError, transaction
from django.db.models import QuerySet, Sum
from django.http import Http404

from accounts.limits import count
from accounts.models import User
from accounts.people import lock
from history.models import SessionItem, WorkoutSession
from history.schemas import SessionIn, SessionTotal
from workouts.mine import visible

# A phone whose guest was forgotten sends a year at once. The rest goes in the next hour.
NEW_PER_HOUR = 500


def totals(sessions: QuerySet[WorkoutSession]) -> list[SessionTotal]:
    """Sessions without their items, the oldest first."""
    sums = {"done": Sum("items__done_reps"), "target": Sum("items__target_reps")}
    rows = sessions.annotate(**sums).order_by("started_at", "pk")
    return [SessionTotal.model_validate(row) for row in rows.values(*SessionTotal.model_fields)]


def save_session(user: User, session_id: uuid.UUID, data: SessionIn) -> SessionTotal:
    """Stores a session once. What is stored never changes, whatever comes later."""
    if not WorkoutSession.objects.filter(pk=session_id).exists():
        count("session", user.pk, NEW_PER_HOUR)
    try:
        with transaction.atomic():
            user = lock(user)
            stored = WorkoutSession.objects.filter(pk=session_id).first()
            if stored and stored.user_id != user.pk:
                raise Http404
            if not stored:
                _create(user, session_id, data)
    except IntegrityError as error:  # somebody else took the same ID at the same moment
        raise Http404 from error
    [total] = totals(user.workout_sessions.filter(pk=session_id))
    return total


def _create(user: User, session_id: uuid.UUID, data: SessionIn) -> None:
    session = WorkoutSession.objects.create(
        pk=session_id, user=user, **data.model_dump(exclude={"items"})
    )
    named = visible(user).filter(pk__in=[item.workout_id for item in data.items if item.workout_id])
    known = set(named.values_list("pk", flat=True))
    SessionItem.objects.bulk_create(
        SessionItem(
            session=session,
            position=position,
            # A deleted or unknown workout: the item keeps its name, without the link.
            workout_id=item.workout_id if item.workout_id in known else None,
            **item.model_dump(exclude={"workout_id"}),
        )
        for position, item in enumerate(data.items, start=1)
    )
