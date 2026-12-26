import uuid
from typing import Any

import pytest

from accounts.models import User
from conftest import Phone, phone_of
from workouts.library import library
from workouts.models import BodyPart, Workout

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
    assert (made.owner, made.suggested_reps) == (None, 5)
    page = f"/admin/workouts/workout/{made.pk}"
    assert owner.post(f"{page}/change/", {**NEW, "suggested_reps": 6}).status_code == 302
    made.refresh_from_db()
    assert made.suggested_reps == 6
    assert owner.post(f"{page}/delete/", {"post": "yes"}).status_code == 302
    assert not Workout.objects.filter(pk=made.pk).exists()


@pytest.mark.parametrize("wrong", [{"suggested_reps": ""}, {"suggested_reps": 51}, {"name": ""}])
def test_a_mistake_is_shown_and_not_stored(owner: Phone, wrong: dict[str, Any]):
    answer = owner.post("/admin/workouts/workout/add/", {**NEW, **wrong})
    assert answer.status_code == 200
    assert "errorlist" in answer.content.decode()
    assert Workout.objects.count() == 9


@pytest.mark.parametrize("page", [f"workout/{library()['workouts'][0]['id']}", "bodypart/knee"])
def test_what_comes_from_the_file_is_only_shown(owner: Phone, page: str):
    path = f"/admin/workouts/{page}"
    assert owner.get(f"{path}/change/").status_code == 200
    assert owner.post(f"{path}/change/", NEW).status_code == 403
    assert owner.post(f"{path}/delete/", {"post": "yes"}).status_code == 403


def test_peoples_own_workouts_are_not_shown(owner: Phone, user: User):
    mine = Workout.objects.create(id=uuid.uuid4(), owner=user, name="My secret workout")
    assert "My secret" not in owner.get("/admin/workouts/workout/").content.decode()
    answer = owner.get(f"/admin/workouts/workout/{mine.pk}/change/", follow=True)
    assert "My secret" not in answer.content.decode()


def test_a_new_body_part(owner: Phone):
    data = {"id": "hand", "name": "Hand", "name_ml": "കൈ", "position": 2}
    assert owner.post("/admin/workouts/bodypart/add/", data).status_code == 302
    assert BodyPart.objects.count() == 2
