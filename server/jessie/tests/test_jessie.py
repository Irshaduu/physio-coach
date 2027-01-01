import io
import json
import logging
import time
from email.message import Message
from typing import Any
from urllib.error import HTTPError, URLError

import pytest

from accounts.models import Counter, User
from conftest import Phone, phone_of, problem
from jessie import ai, api
from jessie.briefing import briefing
from jessie.schemas import Topic
from workouts.library import library

pytestmark = pytest.mark.django_db

COUNTED = {
    "daily_goal": 1,
    "sessions_today": 1,
    "days_since_last": 0,
    "days_in_a_row": 6,
    "week_days": 6,
    "week_average": 91,
    "week_before_days": 4,
    "week_before_average": 74,
    "month_days": 17,
    "month_average": 82,
    "all_days": 23,
}
LINE = {
    "name": "Cat and cow",
    "reps": 10,
    "hold_seconds": 5,
    "rest_seconds": 8,
    "both_sides": False,
    "done": 45,
    "wanted": 60,
}


def answer(say: str = "Good idea.", **more: Any) -> dict[str, Any]:
    return {"alarm": "none", "topic": "none", "part": "none", "exercises": [], "say": say} | more


class Gateway:
    """The other side: it answers with the next of `says`, and remembers what it was asked."""

    def __init__(self) -> None:
        self.says: list[Any] = [answer()]
        self.asked: list[dict[str, Any]] = []
        self.key = ""

    def __call__(self, request: Any, timeout: float) -> io.BytesIO:
        assert request.full_url == "https://ai-gateway.vercel.sh/v1/chat/completions"
        assert 0 < timeout < 15  # the phone does not wait longer
        self.asked.append(json.loads(request.data))
        self.key = request.headers["Authorization"]
        said = self.says.pop(0) if len(self.says) > 1 else self.says[0]
        if isinstance(said, Exception):
            raise said
        content = said if isinstance(said, str) else json.dumps(said)
        return io.BytesIO(json.dumps({"choices": [{"message": {"content": content}}]}).encode())


@pytest.fixture(autouse=True)
def there(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Gateway:
    settings.JESSIE_AI, settings.AI_GATEWAY_API_KEY = "company/model", "a made-up key"
    side = Gateway()
    monkeypatch.setattr(ai, "urlopen", side)
    return side


def ask(phone: Phone, words: str = "what now", **more: Any) -> Any:
    empty: dict[str, Any] = {"language": "en", "before": [], "plan": [], "counted": None}
    return phone.ask("POST", "/jessie", empty | {"words": words} | more)


def test_she_answers_and_nobody_keeps_the_question(signed_in: Phone, there: Gateway, user: User):
    there.says = [answer("Try this one.", exercises=["cat-cow"])]
    said = ask(signed_in, "my back is stiff", plan=[LINE], counted=COUNTED)
    assert (said.status_code, said.json()) == (200, there.says[0])
    [body] = there.asked
    assert (body["model"], there.key) == ("company/model", "Bearer a made-up key")
    assert body["providerOptions"]["gateway"] == {
        "only": ["company"],
        "zeroDataRetention": True,
        "disallowPromptTraining": True,
    }
    assert body["messages"][-1] == {"role": "user", "content": "my back is stiff"}
    about = body["messages"][1]["content"]
    assert "1. Cat and cow: 10 times, 5 s each, 8 s rest. In the last 14 days 45 of 60" in about
    assert "Days in a row: 6." in about
    # Who it is, the company never hears.
    assert not any(word in json.dumps(body) for word in (user.username, user.first_name))


def test_what_she_hears_of_somebody_new(signed_in: Phone, there: Gateway):
    ask(signed_in, language="ml")
    about = there.asked[0]["messages"][1]["content"]
    assert "Malayalam" in about
    assert "The plan is empty" in about
    assert "nothing has been counted" in about


def test_earlier_questions_come_along_in_their_order(signed_in: Phone, there: Gateway):
    before = [
        {"words": "one for my knee", "answer": answer("This one.", exercises=["quad-set"])},
        {"words": "chest pain", "answer": answer("", alarm="urgent")},
    ]
    ask(signed_in, "and the other side?", before=before)
    talk = there.asked[0]["messages"][2:]
    assert [each["role"] for each in talk] == ["user", "assistant", "user", "assistant", "user"]
    assert json.loads(talk[1]["content"]) == before[0]["answer"]
    assert json.loads(talk[3]["content"])["alarm"] == "urgent"


def test_with_an_alarm_she_says_nothing_else(signed_in: Phone, there: Gateway):
    there.says = [answer("Just rest.", alarm="doctor", topic="pain", exercises=["quad-set"])]
    assert ask(signed_in).json() == answer("", alarm="doctor")


def test_only_exercises_that_the_app_has(signed_in: Phone, there: Gateway):
    some = ["no-such-thing", "plank", "plank", "cat-cow", "quad-set", "bridge"]
    there.says = [answer(exercises=some, part="knee"), answer(part="knee"), answer(part="tail")]
    first = ask(signed_in).json()
    assert (first["exercises"], first["part"]) == (["plank", "cat-cow", "quad-set"], "none")
    assert [ask(signed_in).json()["part"] for _ in range(2)] == ["knee", "none"]


def test_plain_words_only(signed_in: Phone, there: Gateway):
    there.says = [answer("**Slowly**,\n\n- and  breathe. ")]
    assert ask(signed_in).json()["say"] == "Slowly, - and breathe."


def test_malayalam_comes_in_the_letters_that_somebody_types(signed_in: Phone, there: Gateway):
    there.says = [answer("സാരമില്ല, phone-ൽ ഉണ്ട്.")]
    manglish = ["innale cheythilla, marannu poyi", "athu evide"]
    before = [{"words": manglish[0], "answer": answer("saaramilla")}]
    latin = "saaramilla, phone-il undu."
    assert ask(signed_in, manglish[0]).json()["say"] == latin
    assert ask(signed_in, "evide", before=before, language="ml").json()["say"] == latin
    for words in ("ഇന്നലെ ചെയ്തില്ല", "ok"):
        assert ask(signed_in, words, language="ml").json()["say"] == there.says[0]["say"]


def test_a_number_that_nobody_has_told_her_is_asked_for_again(signed_in: Phone, there: Gateway):
    there.says = [answer("You did 12 days in a row!"), answer("You did 6 days in a row!")]
    assert ask(signed_in, counted=COUNTED).json()["say"] == "You did 6 days in a row!"
    assert "12" in there.asked[1]["messages"][-1]["content"]


def test_and_if_it_is_still_wrong_the_phone_says_the_numbers(signed_in: Phone, there: Gateway):
    there.says = [answer("12 days!"), answer("13 days!")]
    assert ask(signed_in, counted=COUNTED).json() == answer("")
    assert len(there.asked) == 2


def test_numbers_that_she_may_say(signed_in: Phone, there: Gateway):
    """What the app has counted, what the person says, and the smallest ones."""
    there.says = [answer("91%, 45 of 60, and 10 days in two weeks. A 5k on the 30th? One or 2.")]
    said = ask(signed_in, "a 5k on the 30th, ok?", plan=[LINE], counted=COUNTED)
    assert said.json()["say"] == there.says[0]["say"]
    there.says = [answer("൬ ദിവസം")]  # 6, in the letters of Malayalam
    assert ask(signed_in, counted=COUNTED).json()["say"] == "6 divasam"


@pytest.mark.parametrize(
    "said",
    [
        HTTPError("", 402, "no credit", Message(), None),
        HTTPError("", 500, "broken", Message(), None),
        URLError("no way there"),
        TimeoutError(),
        "this is no answer",
        json.dumps({"say": "half of it"}),
        answer(""),
        answer("x" * 1000),
    ],
    ids=str,
)
def test_without_an_answer_the_phone_hears_that(
    signed_in: Phone, there: Gateway, said: Any, caplog: pytest.LogCaptureFixture
):
    there.says = [said]
    with caplog.at_level(logging.DEBUG):
        assert problem(ask(signed_in, "my secret pain")) == (503, "resting")
    assert "secret" not in caplog.text


def test_she_does_not_try_again_when_it_took_long(
    signed_in: Phone, there: Gateway, monkeypatch: pytest.MonkeyPatch
):
    clock = iter([0, 0, 12.5])
    monkeypatch.setattr(time, "monotonic", lambda: next(clock))
    there.says = ["no answer"]
    assert problem(ask(signed_in)) == (503, "resting")
    assert len(there.asked) == 1


@pytest.mark.parametrize("missing", ["JESSIE_AI", "AI_GATEWAY_API_KEY"])
def test_switched_off(signed_in: Phone, there: Gateway, settings: Any, missing: str):
    setattr(settings, missing, "")
    assert problem(ask(signed_in)) == (503, "resting")
    assert there.asked == []
    assert not Counter.objects.exists()


def test_the_host_brings_the_key_along(signed_in: Phone, there: Gateway, settings: Any):
    settings.AI_GATEWAY_API_KEY = ""
    signed_in.defaults["HTTP_X_VERCEL_OIDC_TOKEN"] = "the host's own"
    assert ask(signed_in).status_code == 200
    assert there.key == "Bearer the host's own"


def test_a_day_has_its_limits(
    user: User, other: User, guest: User, monkeypatch: pytest.MonkeyPatch, there: Gateway
):
    for name, most in (("OF_ONE_PERSON", 2), ("FROM_ONE_ADDRESS", 3), ("OF_ALL", 4)):
        monkeypatch.setattr(api, name, most)

    def asks(who: User, times: int, place: str) -> list[int]:
        phone = phone_of(who)
        phone.defaults["HTTP_X_FORWARDED_FOR"] = place
        return [ask(phone).status_code for _ in range(times)]

    assert asks(user, 3, "192.0.2.1") == [200, 200, 429]  # one person
    assert asks(other, 2, "192.0.2.1") == [200, 429]  # one address
    assert asks(guest, 2, "192.0.2.2") == [200, 429]  # everybody
    assert len(there.asked) == 4


@pytest.mark.parametrize("words", ["", "   ", "x" * 501])
def test_what_is_no_question(signed_in: Phone, there: Gateway, words: str):
    assert problem(ask(signed_in, words)) == (422, "invalid")
    assert there.asked == []


def test_the_briefing_has_every_exercise_and_every_topic():
    told = briefing()
    assert all(f"\n{each['slug']}: {each['name']}." in told for each in library()["workouts"])
    assert all(f'"{topic}"' in told for topic in Topic.__args__)  # type: ignore[attr-defined]
