from typing import Any
from unicodedata import normalize

import pytest

from accounts.models import Counter, User
from conftest import Phone, at_once, phone_of, problem

pytestmark = pytest.mark.django_db

RIGHT = {"username": "asha", "password": "a long password"}
WRONG = {"username": "asha", "password": "not the password"}


def sign_in(data: dict[str, str], address: str = "10.0.0.1") -> Any:
    return Phone().ask("POST", "/auth/sign-in", data, REMOTE_ADDR=address)


def test_signing_in_lasts_a_year(user: User):
    phone = Phone()
    answer = phone.ask("POST", "/auth/sign-in", RIGHT)
    assert answer.json()["username"] == "asha"
    assert answer.cookies["sessionid"]["max-age"] == 365 * 24 * 60 * 60
    assert phone.ask("PATCH", "/me", {}).status_code == 200


@pytest.mark.parametrize("data", [WRONG, {**RIGHT, "username": "nobody"}])
def test_a_wrong_sign_in_is_400(user: User, data: dict[str, str]):
    assert problem(sign_in(data)) == (400, "wrong_sign_in")


def test_a_capital_letter_or_a_space_from_the_keyboard_does_not_matter(user: User):
    assert sign_in({**RIGHT, "username": "Asha "}).status_code == 200


def test_two_old_names_that_differ_only_in_capitals_stay_apart(user: User):
    User.objects.create_user("Asha", "a third password")
    assert sign_in(RIGHT).json()["name"] == "Asha"
    assert sign_in({"username": "Asha", "password": "a third password"}).json()["name"] == ""


def test_nobody_signs_in_to_a_guest_or_a_demo(guest: User):
    User.objects.create_user("demo-1", "a long password", is_demo=True)
    for username, password in ((guest.username, "s" * 43), ("demo-1", "a long password")):
        answer = sign_in({"username": username, "password": password})
        assert problem(answer) == (400, "wrong_sign_in")


def test_ten_wrong_tries_for_one_name_from_anywhere(user: User):
    codes = [sign_in(WRONG, f"10.0.0.{n}").status_code for n in range(12)]
    assert codes == [400] * 10 + [429] * 2
    assert sign_in(RIGHT, "10.0.1.1").status_code == 429
    Counter.objects.update(ends_at=0)
    assert sign_in(RIGHT).status_code == 200


def test_thirty_wrong_tries_from_one_address(user: User):
    codes = [sign_in({**WRONG, "username": f"name{n}"}).status_code for n in range(31)]
    assert codes == [400] * 30 + [429]
    assert sign_in(RIGHT, "10.0.0.2").status_code == 200


def test_an_address_over_its_limit_cannot_lock_out_more_people(user: User):
    for n in range(30):
        sign_in({**WRONG, "username": f"name{n}"})
    assert {sign_in(WRONG).status_code for _ in range(11)} == {429}
    assert sign_in(RIGHT, "10.0.0.2").status_code == 200


def test_other_letters_for_the_same_name_do_not_give_more_tries(user: User):
    for n in range(10):
        sign_in(WRONG, f"10.0.0.{n}")
    # PostgreSQL finds "asha" for this too: it has a long s.
    assert sign_in({**RIGHT, "username": "a\u017fha"}, "10.0.1.1").status_code == 429


def test_the_same_name_written_by_another_keyboard(user: User):
    name = "ജൊസഫ്"
    User.objects.filter(pk=user.pk).update(username=normalize("NFC", name))
    assert sign_in({**RIGHT, "username": normalize("NFD", name)}).status_code == 200


def test_right_ones_are_not_counted(user: User):
    assert {sign_in(RIGHT).status_code for _ in range(12)} == {200}


@pytest.mark.parametrize("data", [{}, {**RIGHT, "username": ""}, {**RIGHT, "password": "x" * 129}])
def test_bad_input(data: dict[str, str]):
    assert problem(sign_in(data)) == (422, "invalid")


def test_a_character_the_database_refuses(user: User):
    assert sign_in({**RIGHT, "username": "as\x00ha"}).status_code == 200


def test_signing_out(signed_in: Phone):
    assert signed_in.ask("POST", "/auth/sign-out").status_code == 204
    assert problem(signed_in.ask("PATCH", "/me", {})) == (401, "signed_out")


# --- Save my progress ---

NEW = {"username": "chitra", "password": "seven green parrots"}


def test_a_guest_becomes_an_account(guest: User):
    phone = phone_of(guest)
    answer = phone.ask("POST", "/auth/save", NEW)
    assert (answer.json()["username"], answer.json()["is_guest"]) == ("chitra", False)
    assert phone.ask("PATCH", "/me", {}).status_code == 200
    assert sign_in(NEW).status_code == 200
    assert User.objects.get().pk == guest.pk


def test_save_again_after_a_lost_answer(guest: User):
    phone = phone_of(guest)
    phone.ask("POST", "/auth/save", NEW)
    assert phone_of(guest).ask("POST", "/auth/save", NEW).status_code == 401  # an old password
    assert phone.ask("POST", "/auth/save", NEW).json()["username"] == "chitra"


def test_a_guest_who_was_saved_is_told_to_sign_in(guest: User):
    phone_of(guest).ask("POST", "/auth/save", NEW)
    data = {"id": str(guest.guest_id), "secret": "s" * 43, "language": "en"}
    assert problem(Phone().ask("POST", "/auth/guest", data)) == (409, "saved")


@pytest.mark.django_db(transaction=True)
def test_save_twice_at_once(guest: User):
    first, second = phone_of(guest), Phone()
    second.cookies = first.cookies
    answers = at_once(
        lambda: first.ask("POST", "/auth/save", NEW), lambda: second.ask("POST", "/auth/save", NEW)
    )
    # One may find its cookie changed halfway. It is told to sign in, which works.
    assert {answer.status_code for answer in answers} in ({200}, {200, 401})
    assert sign_in(NEW).status_code == 200


@pytest.mark.django_db(transaction=True)
def test_two_guests_want_the_same_name_at_once(guest: User):
    second = User.objects.create_user("guest-2", "s" * 43, is_guest=True)
    phones = [phone_of(guest), phone_of(second)]
    answers = at_once(
        lambda: phones[0].ask("POST", "/auth/save", NEW),
        lambda: phones[1].ask("POST", "/auth/save", NEW),
    )
    assert sorted(answer.status_code for answer in answers) == [200, 409]


@pytest.mark.parametrize("username", ["asha", "ASHA", "guest-7", "Guest-7"])
def test_a_name_that_is_taken(user: User, guest: User, username: str):
    answer = phone_of(guest).ask("POST", "/auth/save", {**NEW, "username": username})
    assert problem(answer) == (409, "username_taken")


@pytest.mark.parametrize("password", ["x", "1234567", "password", "9081726354", "chitra12"])
def test_a_weak_password(guest: User, password: str):
    answer = phone_of(guest).ask("POST", "/auth/save", {**NEW, "password": password})
    assert problem(answer) == (422, "weak_password")
    guest.refresh_from_db()
    assert guest.is_guest


def test_an_account_does_not_get_a_second_name(signed_in: Phone):
    assert problem(signed_in.ask("POST", "/auth/save", NEW)) == (409, "username_taken")


@pytest.mark.parametrize("username", ["", "ab", " a ", "x" * 31])
def test_a_name_too_short_or_too_long(guest: User, username: str):
    answer = phone_of(guest).ask("POST", "/auth/save", {**NEW, "username": username})
    assert (problem(answer), answer.json()["field"]) == ((422, "invalid"), "username")


def test_a_name_in_malayalam(guest: User):
    name = {**NEW, "username": "മിനി ചേച്ചി"}
    assert phone_of(guest).ask("POST", "/auth/save", name).status_code == 200
    assert sign_in(name).status_code == 200
