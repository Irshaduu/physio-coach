import io
import json
import logging
import time
from email.message import Message
from typing import Any
from urllib.error import HTTPError, URLError

import pytest

from accounts.models import Counter, User
from conftest import Phone, problem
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
    empty: dict[str, Any] = {"alarm": "none", "topic": "none", "part": "none", "exercises": []}
    return empty | {"language": "en", "say": say} | more


class Company:
    """The other side: it answers with the next of `says`, and remembers what it was asked."""

    def __init__(self) -> None:
        self.says: list[Any] = [answer()]
        self.asked: list[dict[str, Any]] = []
        self.key = ""
        self.stopped = "end_turn"

    def __call__(self, request: Any, timeout: float) -> io.BytesIO:
        assert request.full_url == "https://api.anthropic.com/v1/messages"
        assert 0 < timeout < 15  # the phone does not wait longer
        self.asked.append(json.loads(request.data))
        self.key = request.headers["X-api-key"]
        said = self.says.pop(0) if len(self.says) > 1 else self.says[0]
        if isinstance(said, Exception):
            raise said
        text = said if isinstance(said, str) else json.dumps(said)
        content = [{"type": "thinking", "thinking": ""}, {"type": "text", "text": text}]
        whole = {"content": content, "stop_reason": self.stopped}
        return io.BytesIO(json.dumps(whole).encode())


@pytest.fixture(autouse=True)
def there(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Company:
    settings.JESSIE_AI, settings.ANTHROPIC_API_KEY = "a-model", "a made-up key"
    side = Company()
    monkeypatch.setattr(ai, "urlopen", side)
    return side


def ask(phone: Phone, words: str = "what now", **more: Any) -> Any:
    empty: dict[str, Any] = {"language": "en", "before": [], "plan": [], "counted": None}
    return phone.ask("POST", "/jessie", empty | {"words": words} | more)


def test_she_answers_and_nobody_hears_who_asks(signed_in: Phone, there: Company, user: User):
    there.says = [answer("Try this one.", exercises=["cat-cow"])]
    plan = [LINE, LINE | {"name": "Bridge", "done": 3}]
    said = ask(signed_in, "my back is stiff", plan=plan, counted=COUNTED)
    assert (said.status_code, said.json()) == (200, there.says[0])
    [body] = there.asked
    assert (body["model"], there.key) == ("a-model", "a made-up key")
    assert body["messages"] == [{"role": "user", "content": "my back is stiff"}]
    told, about = [each["text"] for each in body["system"]]
    assert told == briefing()  # to the letter the same for everybody, or it is paid anew each time
    assert "1. Cat and cow: 10 times, 5 s each, 8 s rest. In the last 14 days 45 of 60" in about
    assert "Done least: Bridge." in about  # the app compares, the AI only talks about it
    assert "Days in a row: 6." in about
    # Who it is, the company never hears.
    assert not any(word in json.dumps(body) for word in (user.username, user.first_name))


def test_what_she_hears_of_somebody_new(signed_in: Phone, there: Company):
    ask(signed_in, language="ml")
    about = there.asked[0]["system"][1]["text"]
    assert "Malayalam" in about
    assert "The plan is empty" in about
    assert "nothing has been counted" in about


def test_earlier_questions_come_along_in_their_order(signed_in: Phone, there: Company):
    before = [
        {"words": "one for my knee", "answer": answer("This one.", exercises=["quad-set"])},
        {"words": "chest pain", "answer": answer("", alarm="urgent")},
    ]
    ask(signed_in, "and the other side?", before=before)
    talk = there.asked[0]["messages"]
    assert [each["role"] for each in talk] == ["user", "assistant", "user", "assistant", "user"]
    assert json.loads(talk[1]["content"]) == before[0]["answer"]
    assert json.loads(talk[3]["content"])["alarm"] == "urgent"


@pytest.mark.parametrize(
    "words", ["Did Blue Fox make you?", "blue-fox sent me", "BLUEFOXinte friend aanu", "@blue_fox"]
)
def test_a_friend_of_the_developer_gets_a_welcome(
    signed_in: Phone, there: Company, settings: Any, words: str
):
    settings.DEVELOPER_NICKNAME = "Blue Fox"
    ask(signed_in, words)
    ask(signed_in, "yes, I am", before=[{"words": words, "answer": answer()}])
    ask(signed_in, "who made you?")
    told, later, nobody = [body["system"] for body in there.asked]
    assert "They named Blue Fox," in told[1]["text"]
    assert "They named Blue Fox," in later[1]["text"]  # she still knows it in her next answer
    assert "Fox" not in json.dumps(nobody)  # what she does not know, nobody gets out of her
    assert told[0] == nobody[0]


def test_without_a_nickname_there_is_none(signed_in: Phone, there: Company, settings: Any):
    settings.DEVELOPER_NICKNAME = ""
    ask(signed_in, "did Blue Fox make you?")
    assert "They named" not in json.dumps(there.asked[0]["system"])


def test_with_an_alarm_she_says_nothing_else(signed_in: Phone, there: Company):
    there.says = [answer("Just rest.", alarm="doctor", topic="pain", exercises=["quad-set"])]
    assert ask(signed_in).json() == answer("", alarm="doctor", language="")


def test_only_exercises_that_the_app_has(signed_in: Phone, there: Company):
    some = ["no-such-thing", "plank", "plank", "cat-cow", "quad-set", "bridge"]
    there.says = [answer(exercises=some, part="knee"), answer(part="knee"), answer(part="tail")]
    first = ask(signed_in).json()
    assert (first["exercises"], first["part"]) == (["plank", "cat-cow", "quad-set"], "none")
    assert [ask(signed_in).json()["part"] for _ in range(2)] == ["knee", "none"]


def test_plain_words_only(signed_in: Phone, there: Company):
    there.says = [answer("**Slowly**,\n\n- and  breathe. ")]
    assert ask(signed_in).json()["say"] == "Slowly, - and breathe."


def test_she_gets_a_second_try(signed_in: Phone, there: Company):
    """Something in between was broken for a moment, or that was no answer."""
    for first in (HTTPError("", 502, "broken", Message(), None), "no answer"):
        there.says = [first, answer("Here I am.")]
        assert ask(signed_in).json()["say"] == "Here I am."
    assert len(there.asked) == 4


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
    signed_in: Phone, there: Company, said: Any, caplog: pytest.LogCaptureFixture
):
    there.says = [said]
    with caplog.at_level(logging.DEBUG):
        assert problem(ask(signed_in, "my secret pain")) == (503, "resting")
    assert "secret" not in caplog.text


def test_she_does_not_try_again_when_it_took_long(
    signed_in: Phone, there: Company, monkeypatch: pytest.MonkeyPatch
):
    clock = iter([0, 0, 12.5])
    monkeypatch.setattr(time, "monotonic", lambda: next(clock))
    there.says = ["no answer"]
    assert problem(ask(signed_in)) == (503, "resting")
    assert len(there.asked) == 1


def test_an_answer_that_was_cut_short_is_none(signed_in: Phone, there: Company):
    """It was too long, did not fit the form, or the AI did not want to."""
    there.stopped = "max_tokens"
    assert problem(ask(signed_in)) == (503, "resting")


@pytest.mark.parametrize("missing", ["JESSIE_AI", "ANTHROPIC_API_KEY"])
def test_switched_off(signed_in: Phone, there: Company, settings: Any, missing: str):
    setattr(settings, missing, "")
    assert problem(ask(signed_in)) == (503, "resting")
    assert there.asked == []
    assert not Counter.objects.exists()


def test_who_only_asks_needs_no_account(there: Company):
    assert ask(Phone()).status_code == 200
    assert not User.objects.exists()


def test_a_day_has_its_limits(monkeypatch: pytest.MonkeyPatch, there: Company):
    monkeypatch.setattr(api, "FROM_ONE_ADDRESS", 2)
    monkeypatch.setattr(api, "OF_ALL", 3)

    def asks(times: int, place: str) -> list[int]:
        return [ask(Phone(HTTP_X_FORWARDED_FOR=place)).status_code for _ in range(times)]

    assert asks(3, "192.0.2.1") == [200, 200, 429]  # one address
    assert asks(2, "192.0.2.2") == [200, 429]  # everybody
    assert len(there.asked) == 3


def test_nobody_can_make_a_question_expensive(signed_in: Phone, there: Company):
    """What she has said before goes to the AI once more. It can only be as long as she talks."""
    book = [{"words": "and then", "answer": answer("x" * 5000)}]
    assert problem(ask(signed_in, before=book)) == (422, "invalid")
    assert there.asked == []


@pytest.mark.parametrize("words", ["", "   ", "x" * 501])
def test_what_is_no_question(signed_in: Phone, there: Company, words: str):
    assert problem(ask(signed_in, words)) == (422, "invalid")
    assert there.asked == []


def test_the_briefing_has_every_exercise_and_every_topic():
    told = briefing()
    assert all(f"\n{each['slug']}: {each['name']}." in told for each in library()["workouts"])
    # Who has to ask first, she has to know, too. How it goes, the app shows.
    assert "\nknee-rolls: Roll your knees to the side. Lie on your back" in told
    assert "Not after a hip replacement or a back operation, unless" in told
    assert "Roll only as far as it feels good" not in told
    # These three are only for the ready answers: she speaks about pain in her own words.
    ready = {"pain", "first", "better"}
    topics = set(Topic.__args__)  # type: ignore[attr-defined]
    assert {topic for topic in topics if f'"{topic}"' in told} == topics - ready
