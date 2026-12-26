"""The admin for ready-made workouts. People's own workouts are private and not shown here."""

import uuid
from typing import Any

from django import forms
from django.contrib import admin
from django.db.models import QuerySet
from django.http import HttpRequest

from workouts.library import library
from workouts.models import HOLD_SECONDS, REPS, REST_SECONDS, BodyPart, Workout


def _between(limits: tuple[int, int]) -> forms.IntegerField:
    return forms.IntegerField(min_value=limits[0], max_value=limits[1])


class FromFile(admin.ModelAdmin):  # type: ignore[type-arg]
    """Rows from shared/library.json can be looked at. An edit here would be gone at the next
    `migrate`, so they are changed in the file."""

    actions = None  # deleting many at once would not ask has_delete_permission for each row

    def has_change_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return not _in_file(obj) and super().has_change_permission(request, obj)

    def has_delete_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return not _in_file(obj) and super().has_delete_permission(request, obj)


def _in_file(row: Any) -> bool:
    rows = library()["workouts"] + library()["body_parts"]
    return row is not None and str(row.pk) in {known["id"] for known in rows}


class ReadyMadeForm(forms.ModelForm):  # type: ignore[type-arg]
    suggested_reps = _between(REPS)
    suggested_hold_seconds = _between(HOLD_SECONDS)
    suggested_rest_seconds = _between(REST_SECONDS)


@admin.register(Workout)
class ReadyMadeAdmin(FromFile):
    form = ReadyMadeForm
    fields = [
        "body_part",
        ("name", "name_ml"),
        "description",
        "description_ml",
        "static_photo",
        ("suggested_reps", "suggested_hold_seconds", "suggested_rest_seconds"),
    ]
    list_display = ["name", "name_ml", "body_part"]
    list_filter = ["body_part"]
    search_fields = ["name", "name_ml"]

    def get_queryset(self, request: HttpRequest) -> QuerySet[Workout]:
        return super().get_queryset(request).filter(owner=None)

    def save_model(self, request: HttpRequest, obj: Workout, form: Any, change: bool) -> None:
        if not change:
            obj.pk = uuid.uuid4()
        super().save_model(request, obj, form, change)


@admin.register(BodyPart)
class BodyPartAdmin(FromFile):
    list_display = ["name", "name_ml", "position"]
