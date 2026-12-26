"""The ready-made workouts: what is written in shared/library/, and that the server has it."""

import json
import re
import uuid
from collections.abc import Iterator, Mapping
from datetime import timedelta
from typing import Any

import pytest
from django.utils import timezone

from accounts.models import User
from workouts.library import FOLDER, library, load_library
from workouts.models import DESCRIPTION_LENGTH, NAME_LENGTH, BodyPart, Workout
from workouts.schemas import Numbers

# SWITCH: set it to True when every Malayalam text in shared/library/ is written. Until then the
# last test in this file is expected to fail. When the last text is there, it asks for the switch.
MALAYALAM_IS_COMPLETE = False

WORKOUTS = library()["workouts"]
PARTS = [part["id"] for part in library()["body_parts"]]
QUAD_SET = "706f5222-1f8c-537f-a2ed-46c2af054706"

# People have these in their lists since the first version.
FIRST_NINE = {
    QUAD_SET,
    "bea0266d-f01c-5150-8c9b-420a2b95e252",
    "3ea7a544-8d52-5c35-92b4-9150ffeab735",
    "63053f00-9dab-5ac7-8a4a-71e6173a5c5a",
    "8a52c781-09f4-5878-babf-2e03e6b5084d",
    "bc074936-122a-574f-a30f-d08d637cb535",
    "0f4feac0-70a4-545a-9241-cb6f42a9013f",
    "2af12224-a064-5c9a-a537-de5a5d0a3c4f",
    "a0edef47-45de-5f37-a943-9f7da919220f",
}


# --- What is written there ---


def test_every_file_in_the_folder_is_read_and_says_its_own_body_part():
    files = {file.stem: json.loads(file.read_bytes()) for file in FOLDER.glob("*.json")}
    assert set(files) == {"index", *PARTS}
    assert [files[part]["body_part"] for part in PARTS] == PARTS


def test_ids_and_slugs_are_unique():
    ids, slugs = ([workout[key] for workout in WORKOUTS] for key in ("id", "slug"))
    assert len(set(ids)) == len(set(slugs)) == len(WORKOUTS) >= 100
    assert [str(uuid.UUID(workout_id)) for workout_id in ids] == ids
    assert all(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug) for slug in slugs)


def test_the_nine_of_the_first_version_are_still_there():
    assert {workout["id"] for workout in WORKOUTS} >= FIRST_NINE


def test_every_body_part_fits_and_has_workouts_and_a_set():
    for part in library()["body_parts"]:
        BodyPart(**part).clean_fields()
    assert {workout["body_part"] for workout in WORKOUTS} == set(PARTS)
    assert {each["body_part"] for each in library()["sets"]} == set(PARTS)


def test_every_set_names_workouts_that_exist():
    sets, slugs = library()["sets"], {workout["slug"] for workout in WORKOUTS}
    assert len({each["id"] for each in sets}) == len(sets)
    for each in sets:
        assert each["workouts"], each["id"]
        assert set(each["workouts"]) <= slugs, each["id"]
        assert len(set(each["workouts"])) == len(each["workouts"]), each["id"]


@pytest.mark.parametrize("workout", WORKOUTS, ids=lambda workout: workout["slug"])
def test_a_workout_fits(workout: dict[str, Any]):
    """SQLite takes a text of any length. PostgreSQL does not, and then nothing goes online."""
    assert 1 <= len(workout["name"].strip()) <= NAME_LENGTH
    assert 1 <= len(workout["description"].strip()) <= DESCRIPTION_LENGTH
    assert len(workout["name_ml"]) <= NAME_LENGTH
    assert len(workout["description_ml"]) <= DESCRIPTION_LENGTH
    assert Numbers(**workout["suggested"]).model_dump() == workout["suggested"]  # all, in range
    assert workout["sided"] or not workout["suggested"]["both_sides"]


def test_the_starting_numbers_fit():
    numbers = library()["starting_numbers"]
    assert Numbers(**numbers).model_dump() == numbers


# --- In the database ---


@pytest.mark.django_db
def test_all_of_it_is_there_after_migrate():
    ready = Workout.objects.filter(owner=None)
    assert {str(workout.pk) for workout in ready} == {workout["id"] for workout in WORKOUTS}
    assert list(BodyPart.objects.values_list("pk", flat=True)) == PARTS
    one = ready.get(pk=QUAD_SET)
    assert (one.name, one.body_part_id) == ("Press your knee down", "knee")
    assert one.description.startswith("Lie or sit with your leg straight")
    assert one.static_photo == "/library/quad-set.svg"
    numbers = (one.suggested_reps, one.suggested_hold_seconds, one.suggested_rest_seconds)
    assert (*numbers, one.suggested_both_sides) == (10, 5, 3, True)


@pytest.mark.django_db
def test_loading_again_repairs_edits_and_keeps_the_first_day():
    long_ago = timezone.now() - timedelta(days=300)
    before = Workout.objects.get(pk=QUAD_SET)
    changed = {"name": "Changed", "suggested_reps": 50, "suggested_both_sides": False}
    dates = {"created_at": long_ago, "updated_at": long_ago}
    Workout.objects.filter(pk=QUAD_SET).update(body_part="neck", **changed, **dates)
    BodyPart.objects.filter(pk="knee").update(name="Changed", position=99, **dates)
    load_library()
    load_library()
    after, knee = Workout.objects.get(pk=QUAD_SET), BodyPart.objects.get(pk="knee")
    for name in ("name", "suggested_reps", "suggested_both_sides", "body_part_id"):
        assert getattr(after, name) == getattr(before, name)
    assert (knee.name, knee.position) == ("Knee", PARTS.index("knee") + 1)
    assert after.created_at == knee.created_at == long_ago
    assert min(after.updated_at, knee.updated_at) > long_ago
    assert Workout.objects.filter(owner=None).count() == len(WORKOUTS)


@pytest.mark.django_db
def test_a_hundred_workouts_are_two_questions(django_assert_num_queries: Any):
    with django_assert_num_queries(2):
        load_library()


@pytest.mark.django_db
def test_ready_made_workouts_from_the_admin_stay():
    suggested = {"reps": 5, "hold_seconds": 5, "rest_seconds": 0, "both_sides": False}
    made = Workout.objects.create(
        id=uuid.uuid4(),
        name="Wall sit",
        **{f"suggested_{key}": value for key, value in suggested.items()},
    )
    load_library()
    assert Workout.objects.get(pk=made.pk).name == "Wall sit"


@pytest.mark.django_db
def test_nobody_can_keep_an_id_of_the_library(user: User):
    """The files are public before the server has them, so somebody can use an ID first. That must
    not stop the update."""
    Workout.objects.filter(pk=QUAD_SET).delete()
    Workout.objects.create(id=QUAD_SET, owner=user, name="Mine")
    load_library()
    one = Workout.objects.get(pk=QUAD_SET)
    assert (one.owner, one.name) == (None, "Press your knee down")


# --- Malayalam: see the switch at the top ---


def not_in_malayalam(entry: Mapping[str, Any]) -> Iterator[str]:
    """Which of its texts are missing, such as "quad-set: steps_ml". Every step needs its own."""
    for key in entry:
        if key.endswith("_ml"):
            one = isinstance(entry[key], str)
            said = [entry[key]] if one else entry[key]
            needed = 1 if one else len(entry[key.removesuffix("_ml")])
            if len(said) != needed or not all(re.search("[\u0d00-\u0d7f]", each) for each in said):
                yield f"{entry.get('slug', entry['id'])}: {key}"


@pytest.mark.xfail(
    not MALAYALAM_IS_COMPLETE,
    strict=True,
    reason="MALAYALAM_IS_COMPLETE is False. Set it to True as soon as this test passes",
)
def test_every_text_is_there_in_malayalam():
    everything = [*library()["body_parts"], *library()["sets"], *WORKOUTS]
    assert [text for entry in everything for text in not_in_malayalam(entry)] == []
