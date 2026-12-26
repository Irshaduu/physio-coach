import uuid

import pytest

from accounts.models import User
from conftest import Phone, phone_of
from workouts.models import Workout

pytestmark = pytest.mark.django_db


@pytest.fixture
def owner() -> User:
    return User.objects.create_superuser("boss", "a long password")


def test_a_new_password_for_somebody_who_forgot_theirs(owner: User, user: User):
    boss = phone_of(owner)
    page = f"/admin/accounts/user/{user.pk}"
    assert "asha" in boss.get("/admin/accounts/user/").content.decode()
    assert boss.get(f"{page}/change/").status_code == 200
    new = {"password1": "seven green parrots", "password2": "seven green parrots"}
    assert boss.post(f"{page}/password/", new).status_code == 302
    data = {"username": "asha", "password": "seven green parrots"}
    assert Phone().ask("POST", "/auth/sign-in", data).status_code == 200


def test_changing_and_adding_accounts(owner: User, user: User):
    boss = phone_of(owner)
    page = f"/admin/accounts/user/{user.pk}/change/"
    data = {"username": "asha", "first_name": "Mini", "language": "ml", "daily_goal": 2}
    assert boss.post(page, data).status_code == 302
    user.refresh_from_db()
    assert (user.first_name, user.daily_goal, user.is_active) == ("Mini", 2, True)
    assert boss.get("/admin/accounts/user/add/").status_code == 200


def test_the_admin_is_closed_to_everybody_else(user: User):
    assert phone_of(user).get("/admin/accounts/user/").status_code == 302


def test_signing_in_to_the_admin_has_the_same_limits(owner: User, user: User):
    def sign_in(username: str, password: str) -> int:
        data = {"username": username, "password": password}
        status: int = Phone().post("/admin/login/?next=/admin/", data).status_code
        return status

    assert sign_in("asha", "a long password") == 200  # right, but not an admin
    assert sign_in("boss", "a long password") == 302
    for _ in range(10):
        assert sign_in("boss", "wrong") == 200
    assert sign_in("boss", "a long password") == 200  # the form again, with the reason


def test_deleting_an_account_shows_no_names_of_its_workouts(owner: User, user: User):
    Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    boss, page = phone_of(owner), f"/admin/accounts/user/{user.pk}/delete/"
    shown = boss.get(page).content.decode()
    assert "Workouts: 1" in shown
    assert "Wrist curl" not in shown
    assert boss.post(page, {"post": "yes"}).status_code == 302
    assert not User.objects.filter(pk=user.pk).exists()
