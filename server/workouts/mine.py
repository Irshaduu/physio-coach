"""Reading and writing somebody's workouts and list."""

import uuid

from django.db import IntegrityError, transaction
from django.db.models import F, Max, Q, QuerySet
from django.http import Http404

from accounts.models import User
from accounts.people import lock
from config.problems import Refused
from workouts import schemas
from workouts.library import library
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
                user=user, workout=workout, position=last + 1, **library()["starting_numbers"]
            )
    except IntegrityError as error:  # somebody else took the same ID at the same moment
        raise Http404 from error


def my_list(user: User) -> list[schemas.ListRow]:
    rows = user.list_items.values(*schemas.ListRow.model_fields)
    return [schemas.ListRow.model_validate(row) for row in rows]


@transaction.atomic
def save_list(user: User, done: schemas.ListChange) -> None:
    """Does with my list what was done with it on a phone, which may not know what it is by now.

    Only that counts of its rows. The rest stays, with the numbers and in the order of now, and what
    is not here any more was taken out on another phone. New ones stand at the end, and my own are
    always in it.
    """
    user = lock(user)
    found = visible(user).filter(pk__in=[row.workout_id for row in done.rows])
    allowed = set(found.values_list("pk", flat=True))
    sent: dict[uuid.UUID, schemas.ListRow] = {}
    for row in done.rows:
        if row.workout_id in allowed:
            sent.setdefault(row.workout_id, row)
    now = {row.workout_id: row for row in my_list(user)}
    own = list(user.workouts.order_by("created_at").values_list("pk", flat=True))
    added, new, gone = set(done.added), {*done.added, *done.changed}, set(done.gone)

    here = [pk for pk in sent if pk in new or pk in now]
    there = [pk for pk in now if pk not in gone]
    if not done.moved:
        old = [pk for pk in there if pk not in added]
        here = [*old, *(pk for pk in sent if pk in added), *here]
    rows = [
        sent[pk] if pk in sent and pk in new else now.get(pk) or starting(pk)
        for pk in dict.fromkeys([*here, *there, *own])
    ]

    user.list_items.all().delete()
    ListItem.objects.bulk_create(
        ListItem(user=user, position=position, **row.model_dump())
        for position, row in enumerate(rows, start=1)
    )


def starting(workout_id: uuid.UUID) -> schemas.ListRow:
    return schemas.ListRow(workout_id=workout_id, **library()["starting_numbers"])
