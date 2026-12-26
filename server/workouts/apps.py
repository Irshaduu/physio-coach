from typing import Any

from django.apps import AppConfig
from django.db.models.signals import post_migrate


def _load_library(**_: Any) -> None:
    from workouts.library import load_library

    load_library()


class WorkoutsConfig(AppConfig):
    """What people do: workouts, their pictures, and everyone's own list."""

    name = "workouts"

    def ready(self) -> None:
        # After every `migrate` the ready-made workouts match shared/library.json.
        post_migrate.connect(_load_library, sender=self)
