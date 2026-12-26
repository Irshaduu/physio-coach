"""The ready-made workouts. shared/library/ is the truth for them, on the phone and here."""

import json
from functools import cache
from pathlib import Path
from typing import Any, TypedDict

from workouts.models import BodyPart, Workout

FOLDER = Path(__file__).resolve().parents[2] / "shared" / "library"


class Numbers(TypedDict):
    reps: int
    hold_seconds: int
    rest_seconds: int
    both_sides: bool


class Part(TypedDict):
    id: str
    name: str
    name_ml: str
    position: int


class ReadyMade(TypedDict):
    """What the server needs of a workout. Its file says more, such as the steps, for the phone."""

    id: str
    slug: str  # also the name of its picture
    body_part: str
    name: str
    name_ml: str
    also: str  # what a physiotherapist calls it, such as "Quad set"
    description: str
    description_ml: str
    suggested: Numbers


class WorkoutSet(TypedDict):
    """A few workouts that go well together."""

    id: str
    body_part: str
    workouts: list[str]  # their slugs, in order


class Library(TypedDict):
    starting_numbers: Numbers  # for a workout nobody has set numbers for yet
    body_parts: list[Part]
    sets: list[WorkoutSet]
    workouts: list[ReadyMade]


@cache
def library() -> Library:
    data: Library = _read("index")
    data["workouts"] = [
        workout | {"body_part": part["id"]}
        for part in data["body_parts"]
        for workout in _read(part["id"])["workouts"]
    ]
    return data


def _read(name: str) -> Any:
    return json.loads((FOLDER / f"{name}.json").read_text(encoding="utf-8"))


def workouts_of_set(set_id: str) -> list[ReadyMade]:
    [slugs] = [each["workouts"] for each in library()["sets"] if each["id"] == set_id]
    by_slug = {workout["slug"]: workout for workout in library()["workouts"]}
    return [by_slug[slug] for slug in slugs]


def load_library() -> None:
    """Writes the files into the database. Runs after every `migrate`, and is safe to repeat.

    Ready-made workouts that were added in the admin have other IDs and stay as they are.
    """
    _store([BodyPart(**part) for part in library()["body_parts"]])
    _store(
        [
            Workout(
                id=workout["id"],
                body_part_id=workout["body_part"],
                name=workout["name"],
                name_ml=workout["name_ml"],
                description=workout["description"],
                description_ml=workout["description_ml"],
                static_photo=f"/library/{workout['slug']}.svg",
                **{f"suggested_{key}": value for key, value in workout["suggested"].items()},
            )
            for workout in library()["workouts"]
        ]
    )


def _store[Row: (BodyPart, Workout)](rows: list[Row]) -> None:
    """One question, however many rows. Of a row that is there already, only `created_at` stays."""
    table = type(rows[0])
    names = [field.name for field in table._meta.concrete_fields]
    table._default_manager.bulk_create(
        rows,
        update_conflicts=True,
        unique_fields=["id"],
        update_fields=[name for name in names if name not in {"id", "created_at"}],
    )
