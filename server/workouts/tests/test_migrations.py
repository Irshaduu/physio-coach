"""A database that is in use keeps everything when the server learns something new."""

import uuid
from collections.abc import Callable, Iterator
from typing import Any

import pytest
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

from workouts.library import library
from workouts.models import ListItem


@pytest.fixture
def at(transactional_db: None) -> Iterator[Callable[[str], Any]]:
    """`at("0001_initial")` changes the tables to how they were then, and gives their models."""

    def go(*names: str) -> Any:
        executor = MigrationExecutor(connection)
        targets = [("workouts", name) for name in names]
        executor.migrate(targets or executor.loader.graph.leaf_nodes("workouts"))
        return executor.loader.project_state(targets).apps

    yield go
    go()  # the other tests need the newest tables


def test_what_was_there_before_both_sides(at: Callable[[str], Any]):
    then = at("0001_initial")
    user = then.get_model("accounts", "User").objects.create(username="asha")
    old = then.get_model("workouts", "Workout")
    mine = old.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    numbers = {"reps": 20, "hold_seconds": 10, "rest_seconds": 5}
    mine.list_items.create(user=user, position=1, **numbers)
    ready = old.objects.filter(owner=None)
    assert ready.count() == len(library()["workouts"])

    now = at("0002_both_sides").get_model("workouts", "Workout")
    assert set(now.objects.filter(owner=None).values_list("suggested_both_sides")) == {(False,)}
    assert now.objects.get(pk=mine.pk).suggested_both_sides is None
    assert now.objects.get(pk=mine.pk).list_items.filter(**numbers, both_sides=False).exists()


def test_the_version_before_goes_on_until_the_new_one_is_online(at: Callable[[str], Any]):
    """The host changes the tables some minutes earlier. What people save meanwhile must arrive."""
    then = at("0001_initial")
    at("0002_both_sides")
    user = then.get_model("accounts", "User").objects.create(username="asha")
    workouts = then.get_model("workouts", "Workout").objects
    mine = workouts.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    mine.list_items.create(user=user, position=1, reps=20, hold_seconds=10, rest_seconds=5)
    assert ListItem.objects.get().both_sides is False


def test_the_texts_of_other_languages_leave_and_there_is_a_way_back(at: Callable[[str], Any]):
    now = at("0004_other_languages_leave")
    user = now.get_model("accounts", "User").objects.create(username="asha")
    mine = now.get_model("workouts", "Workout").objects.create(
        id=uuid.uuid4(), owner=user, name="Wrist curl"
    )
    then = at("0003_no_voice_table")
    old = then.get_model("workouts", "Workout").objects.get(pk=mine.pk)
    assert (old.name, old.name_ml, old.description_ml) == ("Wrist curl", "", "")
    assert set(then.get_model("workouts", "BodyPart").objects.values_list("name_ml")) == {("",)}
