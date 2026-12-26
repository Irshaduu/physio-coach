"""The ready-made workouts. shared/library.json is the truth for them, on the phone and here."""

import json
from functools import cache
from pathlib import Path
from typing import Any

FILE = Path(__file__).resolve().parents[2] / "shared" / "library.json"


@cache
def library() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(FILE.read_text(encoding="utf-8"))
    return data


def starting_numbers() -> dict[str, int]:
    """How often and how long, for a workout nobody has set numbers for yet."""
    numbers: dict[str, int] = library()["starting_numbers"]
    return dict(numbers)


def load_library() -> None:
    """Writes the file into the database. Runs after every `migrate`, and is safe to repeat.

    Ready-made workouts that were added in the admin have other IDs and stay as they are.
    """
    from workouts.models import BodyPart, Workout

    for part in library()["body_parts"]:
        BodyPart.objects.update_or_create(
            id=part["id"],
            defaults={key: part[key] for key in ("name", "name_ml", "position")},
        )
    for workout in library()["workouts"]:
        Workout.objects.update_or_create(
            id=workout["id"],
            defaults={
                "owner": None,
                "body_part_id": workout["body_part"],
                **{
                    key: workout[key]
                    for key in ("name", "name_ml", "description", "description_ml", "static_photo")
                },
                "suggested_both_sides": False,
                **{f"suggested_{key}": value for key, value in workout["suggested"].items()},
            },
        )
