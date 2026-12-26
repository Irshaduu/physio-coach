"""Reading and writing somebody's workouts and list."""

import uuid

from django.db import IntegrityError, transaction
from django.db.models import F, Max, Q, QuerySet
from django.http import Http404

from accounts.models import User
from accounts.people import lock
from config.problems import Refused
from workouts import schemas
from workouts.library import starting_numbers
from workouts.models import BodyPart, ListItem, Workout

MAX_WORKOUTS = 200


def my_workout(user: User, workout_id: uuid.UUID) -> Workout:
    """404 for everything that is not the user's own, ready-made workouts included."""
    workout = Workout.objects.filter(pk=workout_id, owner=user).first()
    if workout is None:
        raise Http404
    return workout


def my_workout_or_gone(user: User, workout_id: uuid.UUID) -> Workout | None:
    """None if there is no such workout (any more), 404 if it is not the user's own."""
    workout = Workout.objects.filter(pk=workout_id).first()
    if workout and workout.owner_id != user.pk:
        raise Http404
    return workout


def visible(user: User) -> QuerySet[Workout]:
    """My own workouts and the ready-made ones."""
    return Workout.objects.filter(Q(owner=user) | Q(owner=None))


def described(workouts: QuerySet[Workout], user: User) -> list[schemas.Workout]:
    """What the phone is told about workouts. Reads the number of a picture, not the picture."""
    return [
        schemas.Workout.model_validate(
            {
                "id": w.pk,
                "mine": w.owner_id == user.pk,
                "name": w.name,
                "description": w.description,
                "name_ml": w.name_ml,
                "description_ml": w.description_ml,
                "body_part": w.body_part_id,
                "photo_url": (
                    f"/api/workouts/{w.pk}/photo?v={w.photo_version}"
                    if w.photo_version
                    else w.static_photo or None
                ),
                "suggested": w.suggested_reps
                and {
                    "reps": w.suggested_reps,
                    "hold_seconds": w.suggested_hold_seconds,
                    "rest_seconds": w.suggested_rest_seconds,
                    "both_sides": w.suggested_both_sides,
                },
            }
        )
        for w in workouts.annotate(photo_version=F("photo__version")).order_by("created_at", "pk")
    ]


def one(user: User, workout_id: uuid.UUID) -> schemas.Workout:
    found = described(Workout.objects.filter(pk=workout_id, owner=user), user)
    if not found:  # deleted a moment ago
        raise Http404
    return found[0]


def save_workout(user: User, workout_id: uuid.UUID, data: schemas.WorkoutIn) -> None:
    """Makes or changes my workout. A new one goes to the end of my list."""
    # A newer phone may know more body parts. That is no reason to refuse its workout.
    part = BodyPart.objects.filter(pk=data.body_part).first() if data.body_part else None
    try:
        with transaction.atomic():
            user = lock(user)
            workout = my_workout_or_gone(user, workout_id)
            if workout:
                workout.name, workout.description = data.name, data.description
                workout.body_part = part
                workout.save(update_fields=["name", "description", "body_part", "updated_at"])
                return
            if user.workouts.count() >= MAX_WORKOUTS:
                raise Refused(422, "invalid", f"{MAX_WORKOUTS} workouts are the most.")
            workout = Workout.objects.create(
                pk=workout_id,
                owner=user,
                name=data.name,
                description=data.description,
                body_part=part,
            )
            last = user.list_items.aggregate(last=Max("position"))["last"] or 0
            ListItem.objects.create(
                user=user, workout=workout, position=last + 1, **starting_numbers()
            )
    except IntegrityError as error:  # somebody else took the same ID at the same moment
        raise Http404 from error


def my_list(user: User) -> list[schemas.ListRow]:
    rows = user.list_items.values(*schemas.ListRow.model_fields)
    return [schemas.ListRow.model_validate(row) for row in rows]


@transaction.atomic
def save_list(user: User, rows: list[schemas.ListRow]) -> None:
    """Replaces the list, but keeps every workout of mine that the phone did not name.

    Another phone may have made it. It goes to the end, with the numbers it had.
    """
    user = lock(user)
    known = visible(user).filter(pk__in=[row.workout_id for row in rows])
    allowed = set(known.values_list("pk", flat=True))
    new: dict[uuid.UUID, dict[str, int]] = {}
    for row in rows:
        if row.workout_id in allowed:
            new.setdefault(row.workout_id, row.model_dump(exclude={"workout_id"}))

    own = user.workouts.order_by("created_at").values_list("pk", flat=True)
    left_out = dict.fromkeys((pk for pk in own if pk not in new), starting_numbers())
    for row in my_list(user):
        if row.workout_id in left_out:
            left_out[row.workout_id] = row.model_dump(exclude={"workout_id"})

    user.list_items.all().delete()
    ListItem.objects.bulk_create(
        ListItem(user=user, workout_id=pk, position=position, **numbers)
        for position, (pk, numbers) in enumerate((new | left_out).items(), start=1)
    )
