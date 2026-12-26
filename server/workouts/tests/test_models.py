import uuid

import pytest
from django.db import IntegrityError

from accounts.models import User
from workouts.library import library, load_library
from workouts.models import BodyPart, ListItem, Workout

pytestmark = pytest.mark.django_db

SUGGESTED = {
    "suggested_reps": 5,
    "suggested_hold_seconds": 5,
    "suggested_rest_seconds": 0,
    "suggested_both_sides": False,
}


def make_workout(owner: User | None, **fields: object) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=owner, **{"name": "Wrist curl", **fields})


def test_the_library_is_loaded_after_migrate():
    ready = Workout.objects.filter(owner=None)
    assert {str(workout.id) for workout in ready} == {w["id"] for w in library()["workouts"]}
    assert BodyPart.objects.get().id == "knee"


def test_loading_again_changes_nothing_and_repairs_edits():
    Workout.objects.filter(name="Quad Sets").update(name="Changed")
    load_library()
    load_library()
    assert Workout.objects.filter(owner=None).count() == 9
    assert Workout.objects.filter(name="Quad Sets").exists()


def test_ready_made_workouts_from_the_admin_stay():
    made = make_workout(None, **SUGGESTED)
    load_library()
    assert Workout.objects.filter(id=made.id).exists()


def test_a_workout_needs_a_name(user: User):
    with pytest.raises(IntegrityError):
        make_workout(user, name="")


@pytest.mark.parametrize("name", SUGGESTED)
def test_only_ready_made_workouts_suggest_numbers(user: User, name: str):
    with pytest.raises(IntegrityError):
        make_workout(user, **{name: SUGGESTED[name]})


@pytest.mark.parametrize("name", SUGGESTED)
def test_ready_made_workouts_must_suggest_numbers(name: str):
    with pytest.raises(IntegrityError):
        make_workout(None, **{**SUGGESTED, name: None})


def test_a_workout_is_in_the_list_once(user: User):
    workout = make_workout(user)
    row = {"user": user, "workout": workout, "reps": 20, "hold_seconds": 10, "rest_seconds": 5}
    ListItem.objects.create(position=1, **row)
    with pytest.raises(IntegrityError):
        ListItem.objects.create(position=2, **row)


@pytest.mark.parametrize(
    ("reps", "hold", "rest"), [(0, 10, 5), (51, 10, 5), (20, 0, 5), (20, 121, 5), (20, 10, 121)]
)
def test_numbers_stay_in_range(user: User, reps: int, hold: int, rest: int):
    with pytest.raises(IntegrityError):
        ListItem.objects.create(
            user=user,
            workout=make_workout(user),
            position=1,
            reps=reps,
            hold_seconds=hold,
            rest_seconds=rest,
        )


def test_deleting_a_person_deletes_their_workouts_but_not_the_library(user: User):
    make_workout(user)
    user.delete()
    assert Workout.objects.count() == 9
