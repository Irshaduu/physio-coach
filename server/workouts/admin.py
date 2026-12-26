"""The admin for ready-made workouts. People's own workouts are private and not shown here."""

import uuid
from typing import Any

from django import forms
from django.contrib import admin
from django.db.models import QuerySet
from django.http import HttpRequest

from workouts.library import library
from workouts.models import HOLD_SECONDS, REPS, REST_SECONDS, Workout


def _between(limits: tuple[int, int]) -> forms.IntegerField:
    return forms.IntegerField(min_value=limits[0], max_value=limits[1])


def _in_file(workout: Workout | None) -> bool:
    return workout is not None and str(workout.pk) in {w["id"] for w in library()["workouts"]}


class ReadyMadeForm(forms.ModelForm):  # type: ignore[type-arg]
    suggested_reps = _between(REPS)
    suggested_hold_seconds = _between(HOLD_SECONDS)
    suggested_rest_seconds = _between(REST_SECONDS)
    suggested_both_sides = forms.BooleanField(required=False)  # not ticked means no, never empty


@admin.register(Workout)
class ReadyMadeAdmin(admin.ModelAdmin):  # type: ignore[type-arg]
    """Workouts from shared/library/ can be looked at. An edit here would be gone at the next
    `migrate`, so they are changed in their file."""

    actions = None  # deleting many at once would not ask has_delete_permission for each one
    form = ReadyMadeForm
    fields = [
        "body_part",
        ("name", "name_ml"),
        "description",
        "description_ml",
        "static_photo",
        ("suggested_reps", "suggested_hold_seconds", "suggested_rest_seconds"),
        "suggested_both_sides",
    ]
    list_display = ["name", "name_ml", "body_part"]
    list_filter = ["body_part"]
    search_fields = ["name", "name_ml"]

    def has_change_permission(self, request: HttpRequest, obj: Workout | None = None) -> bool:
        return not _in_file(obj) and super().has_change_permission(request, obj)

    def has_delete_permission(self, request: HttpRequest, obj: Workout | None = None) -> bool:
        return not _in_file(obj) and super().has_delete_permission(request, obj)

    def get_queryset(self, request: HttpRequest) -> QuerySet[Workout]:
        return super().get_queryset(request).filter(owner=None)

    def get_search_results(
        self, request: HttpRequest, queryset: QuerySet[Workout], search_term: str
    ) -> tuple[QuerySet[Workout], bool]:
        """Finds "Press your knee down" also as "Quad set". Only the files know that name."""
        found, may_repeat = super().get_search_results(request, queryset, search_term)
        words = search_term.casefold().split()
        also = [
            workout["id"]
            for workout in library()["workouts"]
            if all(word in workout["also"].casefold() for word in words)
        ]
        return found | queryset.filter(pk__in=also), may_repeat

    def save_model(self, request: HttpRequest, obj: Workout, form: Any, change: bool) -> None:
        if not change:
            obj.pk = uuid.uuid4()
        super().save_model(request, obj, form, change)
