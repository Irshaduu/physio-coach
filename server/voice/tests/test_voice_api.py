import time
import uuid
from threading import Event
from typing import Any

import pytest
import requests

from accounts.models import User
from conftest import Phone, at_once, phone_of, problem
from voice import makers
from voice.models import VoiceClip
from workouts.library import library
from workouts.models import Workout

pytestmark = pytest.mark.django_db


@pytest.fixture
def workout(user: User) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name="കൈമുട്ട്")


@pytest.fixture
def made(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """What the maker was asked to say. The clip is the text itself."""
    texts: list[str] = []

    def maker(text: str) -> bytes:
        texts.append(text)
        return text.encode()

    monkeypatch.setitem(makers.MAKERS, "fake", maker)
    return texts


def clip(phone: Phone, workout: Workout, part: str = "name") -> Any:
    return phone.get(f"/api/workouts/{workout.pk}/voice/{part}")


def test_the_same_text_is_made_once(signed_in: Phone, workout: Workout, made: list[str]):
    for _ in range(3):
        answer = clip(signed_in, workout)
        assert (answer.status_code, answer["Content-Type"]) == (200, "audio/mpeg")
        assert answer.content.decode() == "കൈമുട്ട്"
    assert made == ["കൈമുട്ട്"]


def test_a_new_text_is_made_again(signed_in: Phone, workout: Workout, made: list[str]):
    clip(signed_in, workout)
    data = {"name": "കഴുത്ത്", "description": "പതുക്കെ"}
    signed_in.ask("PUT", f"/workouts/{workout.pk}", data)
    assert clip(signed_in, workout).content.decode() == "കഴുത്ത്"
    assert clip(signed_in, workout, "description").content.decode() == "പതുക്കെ"
    assert VoiceClip.objects.count() == 2
    assert len(made) == 3


def test_my_name(signed_in: Phone, made: list[str]):
    for _ in range(2):
        assert signed_in.get("/api/me/voice").content == b"Asha"
    signed_in.ask("PATCH", "/me", {"name": "Mini"})
    assert signed_in.get("/api/me/voice").content == b"Mini"
    assert made == ["Asha", "Mini"]
    signed_in.ask("PATCH", "/me", {"name": ""})
    assert problem(signed_in.get("/api/me/voice")) == (404, "not_found")


def test_the_fake_voice_is_sound(signed_in: Phone, workout: Workout):
    assert clip(signed_in, workout).content.startswith(b"\xff\xfb")


@pytest.mark.django_db(transaction=True)
def test_twice_at_once(user: User, workout: Workout):
    phones = [phone_of(user), phone_of(user)]
    answers = at_once(lambda: clip(phones[0], workout), lambda: clip(phones[1], workout))
    assert [answer.status_code for answer in answers] == [200, 200]
    assert VoiceClip.objects.count() == 1


def test_nothing_to_say_or_not_mine(signed_in: Phone, workout: Workout, other: User):
    assert problem(clip(signed_in, workout, "description")) == (404, "not_found")
    assert problem(clip(phone_of(other), workout)) == (404, "not_found")
    ready = Workout.objects.get(pk=library()["workouts"][0]["id"])
    assert problem(clip(signed_in, ready)) == (404, "not_found")  # the app has these already
    assert problem(clip(signed_in, workout, "person")) == (422, "invalid")


def test_sixty_new_clips_an_hour(signed_in: Phone, workout: Workout, made: list[str]):
    clip(signed_in, workout)
    codes = []
    for n in range(60):
        Workout.objects.filter(pk=workout.pk).update(name=f"Name {n}")
        codes.append(clip(signed_in, workout).status_code)
    assert codes == [200] * 59 + [429]
    Workout.objects.filter(pk=workout.pk).update(name="Name 58")
    assert clip(signed_in, workout).status_code == 200  # stored ones are not counted


# --- When the voice does not work ---


def test_a_maker_that_never_answers(
    signed_in: Phone, workout: Workout, monkeypatch: pytest.MonkeyPatch
):
    assert makers.LIMIT_SECONDS <= 8
    monkeypatch.setattr(makers, "LIMIT_SECONDS", 0.2)
    never = Event()

    def maker(text: str) -> bytes:
        never.wait(20)
        return b"too late"

    monkeypatch.setitem(makers.MAKERS, "fake", maker)
    start = time.monotonic()
    answer = clip(signed_in, workout)
    never.set()
    assert problem(answer) == (503, "voice_unavailable")
    assert time.monotonic() - start < 5
    assert not VoiceClip.objects.exists()


def test_a_maker_that_fails(signed_in: Phone, workout: Workout, monkeypatch: pytest.MonkeyPatch):
    def maker(text: str) -> bytes:
        raise AssertionError("No text to speak")

    monkeypatch.setitem(makers.MAKERS, "fake", maker)
    assert problem(clip(signed_in, workout)) == (503, "voice_unavailable")


def test_the_pieces_of_a_long_description_share_one_limit(
    signed_in: Phone, workout: Workout, settings: Any, monkeypatch: pytest.MonkeyPatch
):
    """Each piece alone is fast enough. All of them together are not."""
    settings.VOICE_MAKER = "gtts"
    monkeypatch.setattr(makers, "LIMIT_SECONDS", 1.0)
    sent: list[dict[str, Any]] = []

    def send(self: requests.Session, request: Any, **options: Any) -> requests.Response:
        sent.append(options)
        time.sleep(0.6)
        answer = requests.Response()
        answer.status_code = 200
        answer._content = b'["wrb.fr","jQ1olc","[\\"eA==\\"]"]'
        return answer

    monkeypatch.setattr(requests.Session, "send", send)
    Workout.objects.filter(pk=workout.pk).update(name="Short", description="പതുക്കെ " * 37)
    assert clip(signed_in, workout).content == b"x"
    sent.clear()
    assert problem(clip(signed_in, workout, "description")) == (503, "voice_unavailable")
    time.sleep(0.5)
    assert len(sent) == 2  # of at least three: nothing is sent when nobody waits any more
    assert sent[1]["timeout"] < 0.5 < sent[0]["timeout"] <= 1
    assert all(options["verify"] for options in sent)  # it must really be Google


def test_the_tests_never_reach_google(signed_in: Phone, workout: Workout, settings: Any):
    settings.VOICE_MAKER = "gtts"
    assert problem(clip(signed_in, workout)) == (503, "voice_unavailable")
