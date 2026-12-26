"""Problems found in the review of the server. Each test failed when it was written."""

import io
import unicodedata
import uuid
from collections.abc import Callable, Iterator
from datetime import timedelta
from threading import Thread
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import OperationalError, connection
from django.utils import timezone
from PIL import Image

import accounts.api
import config.bootstrap
import workouts.photos
from accounts.models import User
from conftest import Phone, phone_of, problem
from history.models import SessionItem
from workouts.models import ListItem, Workout

pytestmark = pytest.mark.django_db

GUEST_IN = {"secret": "s" * 43, "language": "en"}
SIGN_IN = {"username": "asha", "password": "a long password"}
NUMBERS = {"reps": 5, "hold_seconds": 5, "rest_seconds": 5}


@pytest.fixture
def workout(user: User) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")


@pytest.fixture
def just_before(
    transactional_db: None, monkeypatch: pytest.MonkeyPatch
) -> Iterator[Callable[..., None]]:
    """`just_before(place, name, other)`: another request arrives the first time `place.name` is
    called. If it has to wait for the first request, that one goes on after a second."""
    started: list[Thread] = []

    def set_up(place: Any, name: str, other: Callable[[], Any]) -> None:
        original = getattr(place, name)

        def request() -> None:
            try:
                other()
            finally:
                connection.close()

        def call(*args: Any, **more: Any) -> Any:
            if not started:
                started.append(Thread(target=request))
                started[0].start()
                started[0].join(timeout=1)
            return original(*args, **more)

        monkeypatch.setattr(place, name, call)

    yield set_up
    for thread in started:
        thread.join()


def quiet(phone: Phone) -> Phone:
    """An error in the server becomes the answer the phone gets, not an error in the test."""
    phone.raise_request_exception = False
    return phone


def session_with(workout: Workout) -> dict[str, Any]:
    item = {"workout_id": str(workout.pk), "name": workout.name, "target_reps": 5}
    return {
        "started_at": "2026-12-26T09:00:00Z",
        "ended_at": "2026-12-26T09:10:00Z",
        "utc_offset_minutes": 330,
        "status": "finished",
        "daily_goal": 1,
        "items": [{**item, "hold_seconds": 5, "done_reps": 5}],
    }


# --- Deleting a workout does not wait for the person's other changes (PostgreSQL) ---


def test_a_session_is_kept_when_its_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, workout: Workout
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    delete = lambda: tablet.ask("DELETE", f"/workouts/{workout.pk}")  # noqa: E731
    just_before(SessionItem.objects, "bulk_create", delete)
    answer = phone.ask("PUT", f"/sessions/{uuid.uuid4()}", session_with(workout))
    assert answer.status_code == 200  # 404 tells the phone to give the session up


def test_a_list_is_kept_when_a_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, workout: Workout
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    delete = lambda: tablet.ask("DELETE", f"/workouts/{workout.pk}")  # noqa: E731
    just_before(ListItem.objects, "bulk_create", delete)
    answer = phone.ask("PUT", "/list", [{"workout_id": str(workout.pk), **NUMBERS}])
    assert answer.status_code == 200


def test_a_photo_when_its_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, workout: Workout
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    delete = lambda: tablet.ask("DELETE", f"/workouts/{workout.pk}")  # noqa: E731
    just_before(workouts.photos, "store", delete)
    assert send_photo(phone, workout, picture()).status_code in {200, 404}


# --- What the phone is told about itself ---


def test_bootstrap_never_says_that_a_guest_has_nothing(
    just_before: Callable[..., None], user: User, guest: User
):
    """The phone would believe it, and empty itself."""
    Workout.objects.create(id=uuid.uuid4(), owner=guest, name="Heel slide")
    phone, other_tab = phone_of(guest), phone_of(guest)
    sign_in = lambda: other_tab.ask("POST", "/auth/sign-in", SIGN_IN)  # noqa: E731
    just_before(config.bootstrap, "me", sign_in)
    answer = phone.ask("GET", "/bootstrap")
    assert answer.status_code == 401 or len(answer.json()["workouts"]) == 1


def test_asking_for_an_unknown_guest_does_not_sign_an_account_out(user: User):
    """The phone asks this after signing in, to learn whether its waiting changes belong to this
    account. "Yes" for an unknown guest sends them to whoever has signed in."""
    phone = phone_of(user)
    answer = phone.ask("POST", "/auth/guest", {"id": str(uuid.uuid4()), **GUEST_IN})
    assert problem(answer) == (409, "saved")
    assert phone.ask("GET", "/bootstrap").json()["me"]["id"] == user.pk


def test_a_guest_who_comes_back_after_a_year_is_not_cleaned_up(guest: User):
    long_ago = timezone.now() - timedelta(days=366)
    User.objects.filter(pk=guest.pk).update(last_seen_at=long_ago)
    phone = Phone()
    assert phone.ask("POST", "/auth/guest", {"id": str(guest.guest_id), **GUEST_IN}).json()
    Phone().ask("POST", "/auth/guest", {"id": str(uuid.uuid4()), **GUEST_IN})  # somebody new
    assert User.objects.filter(pk=guest.pk).exists()


def test_a_guests_things_do_not_move_into_a_closed_account(
    monkeypatch: pytest.MonkeyPatch, user: User, guest: User
):
    User.objects.filter(pk=user.pk).update(google_sub="123", is_active=False)
    monkeypatch.setattr(accounts.api, "google_sub", lambda credential: "123")
    phone_of(guest).ask("POST", "/auth/google", {"credential": "made up"})
    assert User.objects.filter(pk=guest.pk).exists()


# --- Text ---


def test_half_an_emoji(signed_in: Phone, workout: Workout):
    """The phone shortens text with `slice`, which cuts an emoji at the end in two."""
    half = "Asha \ud83d"
    phone = quiet(signed_in)
    answers = [
        phone.ask("PUT", f"/workouts/{uuid.uuid4()}", {"name": half, "description": half}),
        phone.ask("PATCH", "/me", {"name": half}),
    ]
    session = session_with(workout)
    session["items"][0]["name"] = half
    answers.append(phone.ask("PUT", f"/sessions/{uuid.uuid4()}", session))
    assert [answer.status_code for answer in answers] == [200, 200, 200]
    assert answers[0].json()["name"] == answers[1].json()["name"] == "Asha"


def test_the_same_username_written_by_another_keyboard(user: User):
    name = "ജൊസഫ്"
    User.objects.filter(pk=user.pk).update(username=unicodedata.normalize("NFC", name))
    typed = {**SIGN_IN, "username": unicodedata.normalize("NFD", name)}
    assert Phone().ask("POST", "/auth/sign-in", typed).status_code == 200


# --- Limits ---


def wrong_sign_in(username: str, address: str) -> int:
    data = {"username": username, "password": "wrong"}
    answer = Phone(REMOTE_ADDR=address).ask("POST", "/auth/sign-in", data)
    return int(answer.status_code)


def test_an_address_over_its_limit_cannot_lock_out_more_people(user: User):
    for n in range(30):
        wrong_sign_in(f"somebody{n}", "10.0.0.1")
    for _ in range(11):
        assert wrong_sign_in("asha", "10.0.0.1") == 429
    assert Phone(REMOTE_ADDR="10.0.0.2").ask("POST", "/auth/sign-in", SIGN_IN).status_code == 200


def test_other_letters_for_the_same_name_do_not_give_more_tries(user: User):
    """On PostgreSQL only: it finds "asha" for "a\u017fha", which has a long s."""
    for n in range(10):
        wrong_sign_in("asha", f"10.0.0.{n}")
    again = {**SIGN_IN, "username": "a\u017fha"}
    assert Phone().ask("POST", "/auth/sign-in", again).status_code in {400, 429}


# --- Photos ---


def picture(mode: str = "RGB", color: Any = "red", form: str = "JPEG", **more: Any) -> bytes:
    file = io.BytesIO()
    Image.new(mode, (40, 30), color).save(file, form, **more)
    return file.getvalue()


def send_photo(phone: Phone, workout: Workout, content: bytes) -> Any:
    file = SimpleUploadedFile("photo", content)
    return phone.post(f"/api/workouts/{workout.pk}/photo", {"file": file})


def test_a_photo_with_broken_notes_from_the_camera(signed_in: Phone, workout: Workout):
    # Lying on its side, and the maker of the camera is a fraction where a text belongs.
    exif = (
        b"Exif\0\0MM\0*\0\0\0\x08\0\x02"
        b"\x01\x0f\0\x0b\0\0\0\x01\0\0\0\0"
        b"\x01\x12\0\x03\0\0\0\x01\0\x06\0\0"
        b"\0\0\0\0"
    )
    answer = send_photo(quiet(signed_in), workout, picture(exif=exif))
    assert answer.status_code in {200, 422}


def test_a_grey_picture_with_16_bits_does_not_turn_white(signed_in: Phone, workout: Workout):
    assert send_photo(signed_in, workout, picture("I;16", 32768, "PNG")).status_code == 200
    image = Image.open(io.BytesIO(signed_in.get(f"/api/workouts/{workout.pk}/photo").content))
    assert image.convert("L").getpixel((20, 15)) == pytest.approx(128, abs=5)


# --- Answers ---


def test_what_is_private_stays_out_of_every_store(signed_in: Phone):
    assert "no-store" in signed_in.ask("GET", "/bootstrap").headers.get("Cache-Control", "")


def test_without_the_database_the_answer_is_still_a_problem(
    monkeypatch: pytest.MonkeyPatch, signed_in: Phone
):
    def down(*args: Any, **more: Any) -> None:
        raise OperationalError("connection failed")

    monkeypatch.setattr(config.bootstrap, "totals", down)
    answer = quiet(signed_in).ask("GET", "/bootstrap")
    assert answer.status_code >= 500
    assert answer.json()["code"] == "server_error"


def test_the_admin_does_not_show_peoples_own_workouts_when_deleting(user: User, workout: Workout):
    owner = User.objects.create_superuser("owner", "a long password")
    page = phone_of(owner).get(f"/admin/accounts/user/{user.pk}/delete/")
    assert page.status_code == 200
    assert "Wrist curl" not in page.content.decode()
