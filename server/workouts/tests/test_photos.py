import io
import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image, ImageFile

from accounts.models import User
from conftest import Phone, at_once, phone_of, problem, quiet
from workouts import photos
from workouts.library import library
from workouts.models import Workout, WorkoutPhoto

pytestmark = pytest.mark.django_db


@pytest.fixture
def workout(user: User) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")


def picture(size: tuple[int, int] = (40, 30), form: str = "JPEG", **more: Any) -> bytes:
    file = io.BytesIO()
    Image.new("RGB", size, "red").save(file, form, **more)
    return file.getvalue()


def send(phone: Phone, workout_id: Any, content: bytes) -> Any:
    file = SimpleUploadedFile("photo.jpg", content, "image/jpeg")
    return phone.post(f"/api/workouts/{workout_id}/photo", {"file": file})


def stored(phone: Phone, workout: Workout) -> Image.Image:
    answer = phone.get(f"/api/workouts/{workout.pk}/photo")
    assert answer.status_code == 200
    assert answer["Content-Type"] == "image/webp"
    assert answer["Cache-Control"] == "private, no-store"
    return Image.open(io.BytesIO(answer.content))


def test_a_12_megapixel_photo_gets_small_and_loses_where_it_was_made(
    signed_in: Phone, workout: Workout
):
    exif = Image.Exif()
    exif[0x0112] = 6  # lying on its side
    exif[0x8825] = {1: "N", 2: (9.0, 55.0, 0.0)}  # the place
    xmp = b"<x:xmpmeta xmlns:x='adobe:ns:meta/'>a secret place</x:xmpmeta>"
    answer = send(signed_in, workout.pk, picture((4000, 3000), exif=exif, xmp=xmp))
    assert answer.status_code == 200
    assert answer.json()["photo_url"].startswith(f"/api/workouts/{workout.pk}/photo?v=")
    image = stored(signed_in, workout)
    assert (image.format, image.size) == ("WEBP", (960, 1280))
    assert not image.getexif()
    assert not {"exif", "xmp"} & set(image.info)


@pytest.mark.parametrize("form", ["JPEG", "PNG", "WEBP"])
def test_the_kinds_of_picture_it_reads(signed_in: Phone, workout: Workout, form: str):
    assert send(signed_in, workout.pk, picture(form=form)).status_code == 200
    assert stored(signed_in, workout).size == (40, 30)


def test_a_see_through_picture_stays_see_through(signed_in: Phone, workout: Workout):
    file = io.BytesIO()
    Image.new("RGBA", (9, 9), (0, 0, 0, 0)).save(file, "PNG")
    send(signed_in, workout.pk, file.getvalue())
    assert stored(signed_in, workout).mode == "RGBA"


@pytest.mark.parametrize(
    "content",
    [b"no picture", picture()[:200], picture(form="GIF"), b"<svg xmlns='x'/>", picture()[:3]],
)
def test_what_is_no_photo_is_refused(signed_in: Phone, workout: Workout, content: bytes):
    assert problem(send(signed_in, workout.pk, content)) == (422, "not_a_photo")
    assert not WorkoutPhoto.objects.exists()


@pytest.mark.parametrize("size", [(11_000, 8_000), (20_000, 10_000)])
def test_a_huge_picture_is_refused_before_it_is_unpacked(
    signed_in: Phone, workout: Workout, size: tuple[int, int], monkeypatch: pytest.MonkeyPatch
):
    file = io.BytesIO()
    Image.new("1", size).save(file, "PNG")
    assert len(file.getvalue()) < 100_000

    def unpack(self: Any) -> None:
        pytest.fail("The picture was unpacked")

    monkeypatch.setattr(ImageFile.ImageFile, "load", unpack)
    assert problem(send(signed_in, workout.pk, file.getvalue())) == (413, "too_large")


def test_more_than_four_megabytes(signed_in: Phone, workout: Workout):
    for size in (4 * 1024 * 1024 + 1, 5_000_000):
        answer = send(signed_in, workout.pk, picture() + b"x" * size)
        assert problem(answer) == (413, "too_large")


def test_no_file(signed_in: Phone, workout: Workout):
    assert problem(signed_in.post(f"/api/workouts/{workout.pk}/photo")) == (422, "invalid")


def test_a_new_photo_has_a_new_address(signed_in: Phone, workout: Workout):
    addresses = set()
    for _ in range(2):
        addresses.add(send(signed_in, workout.pk, picture()).json()["photo_url"])
    signed_in.delete(f"/api/workouts/{workout.pk}/photo")
    addresses.add(send(signed_in, workout.pk, picture()).json()["photo_url"])
    assert len(addresses) == 3
    assert WorkoutPhoto.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_two_photos_at_once(user: User, workout: Workout):
    phones = [phone_of(user), phone_of(user)]
    answers = at_once(
        lambda: send(phones[0], workout.pk, picture()),
        lambda: send(phones[1], workout.pk, picture()),
    )
    assert [answer.status_code for answer in answers] == [200, 200]
    assert WorkoutPhoto.objects.count() == 1


def test_deleting_a_photo(signed_in: Phone, workout: Workout):
    send(signed_in, workout.pk, picture())
    for _ in range(2):
        assert signed_in.delete(f"/api/workouts/{workout.pk}/photo").status_code == 204
    assert problem(signed_in.get(f"/api/workouts/{workout.pk}/photo")) == (404, "not_found")
    assert signed_in.delete(f"/api/workouts/{uuid.uuid4()}/photo").status_code == 204


def test_a_photo_is_for_its_owner_only(workout: Workout, user: User, other: User):
    send(phone_of(user), workout.pk, picture())
    stranger = phone_of(other)
    for workout_id in (workout.pk, library()["workouts"][0]["id"]):
        path = f"/api/workouts/{workout_id}/photo"
        for answer in (
            stranger.get(path),
            stranger.delete(path),
            send(stranger, workout_id, picture()),
        ):
            assert problem(answer) == (404, "not_found")
    assert WorkoutPhoto.objects.count() == 1


def test_thirty_photos_an_hour(signed_in: Phone, workout: Workout):
    codes = [send(signed_in, workout.pk, picture((1, 1))).status_code for _ in range(31)]
    assert codes == [200] * 30 + [429]


def test_a_photo_when_its_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, workout: Workout
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    just_before(photos, "store", lambda: tablet.ask("DELETE", f"/workouts/{workout.pk}"))
    assert send(phone, workout.pk, picture()).status_code in {200, 404}


def test_a_photo_with_broken_notes_from_the_camera(signed_in: Phone, workout: Workout):
    # Lying on its side, and the maker of the camera is a fraction where a text belongs.
    exif = (
        b"Exif\0\0MM\0*\0\0\0\x08\0\x02"
        b"\x01\x0f\0\x0b\0\0\0\x01\0\0\0\0"
        b"\x01\x12\0\x03\0\0\0\x01\0\x06\0\0"
        b"\0\0\0\0"
    )
    answer = send(quiet(signed_in), workout.pk, picture(exif=exif))
    assert answer.status_code in {200, 422}


def test_a_grey_picture_with_16_bits_does_not_turn_white(signed_in: Phone, workout: Workout):
    file = io.BytesIO()
    Image.new("I;16", (40, 30), 32768).save(file, "PNG")
    assert send(signed_in, workout.pk, file.getvalue()).status_code == 200
    assert stored(signed_in, workout).convert("L").getpixel((20, 15)) == pytest.approx(128, abs=5)
