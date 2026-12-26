import uuid
from typing import Any

import pytest

from accounts.models import User
from conftest import Phone, phone_of
from workouts.library import library
from workouts.models import Workout

pytestmark = pytest.mark.django_db

NEW = {
    "body_part": "knee",
    "name": "Wall sit",
    "name_ml": "ചുമരിൽ ഇരിപ്പ്",
    "description": "",
    "description_ml": "",
    "static_photo": "",
    "suggested_reps": 5,
    "suggested_hold_seconds": 20,
    "suggested_rest_seconds": 10,
}


@pytest.fixture
def owner() -> Phone:
    return phone_of(User.objects.create_superuser("boss", "a long password"))


def test_adding_changing_and_deleting_a_ready_made_workout(owner: Phone):
    assert owner.get("/admin/workouts/workout/add/").status_code == 200
    assert owner.post("/admin/workouts/workout/add/", NEW).status_code == 302
    made = Workout.objects.get(name="Wall sit")
    assert (made.owner, made.suggested_reps, made.suggested_both_sides) == (None, 5, False)
    page = f"/admin/workouts/workout/{made.pk}"
    changed = {**NEW, "suggested_reps": 6, "suggested_both_sides": "on"}
    assert owner.post(f"{page}/change/", changed).status_code == 302
    made.refresh_from_db()
    assert (made.suggested_reps, made.suggested_both_sides) == (6, True)
    assert owner.post(f"{page}/delete/", {"post": "yes"}).status_code == 302
    assert not Workout.objects.filter(pk=made.pk).exists()


@pytest.mark.parametrize("wrong", [{"suggested_reps": ""}, {"suggested_reps": 51}, {"name": ""}])
def test_a_mistake_is_shown_and_not_stored(owner: Phone, wrong: dict[str, Any]):
    answer = owner.post("/admin/workouts/workout/add/", {**NEW, **wrong})
    assert answer.status_code == 200
    assert "errorlist" in answer.content.decode()
    assert Workout.objects.count() == len(library()["workouts"])


def test_what_comes_from_the_file_is_only_shown(owner: Phone):
    path = f"/admin/workouts/workout/{library()['workouts'][0]['id']}"
    assert owner.get(f"{path}/change/").status_code == 200
    assert owner.post(f"{path}/change/", NEW).status_code == 403
    assert owner.post(f"{path}/delete/", {"post": "yes"}).status_code == 403


@pytest.mark.parametrize("words", ["press your knee", "Quad set", "quad  SET"])
def test_searching_by_both_names(owner: Phone, words: str):
    """The app says "Press your knee down". A physiotherapist says "Quad set"."""
    page = owner.get("/admin/workouts/workout/", {"q": words})
    assert [found.name for found in page.context["cl"].queryset] == ["Press your knee down"]


def test_peoples_own_workouts_are_not_shown(owner: Phone, user: User):
    mine = Workout.objects.create(id=uuid.uuid4(), owner=user, name="My secret workout")
    assert "My secret" not in owner.get("/admin/workouts/workout/").content.decode()
    answer = owner.get(f"/admin/workouts/workout/{mine.pk}/change/", follow=True)
    assert "My secret" not in answer.content.decode()
