"""Asks the AI, and believes only what has been checked.

The question goes through Vercel's AI Gateway to the company that runs the model. Each request says
that neither of them may keep it or learn from it. Nothing of it is kept or logged here either.
"""

import json
import logging
import re
import time
from http.client import HTTPException
from typing import Any
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from django.conf import settings
from pydantic import ValidationError

from config.problems import Refused
from jessie.briefing import about, briefing
from jessie.letters import has_malayalam, in_latin
from jessie.schemas import Answer, Question
from workouts.library import library

log = logging.getLogger(__name__)

ADDRESS = "https://ai-gateway.vercel.sh/v1/chat/completions"
ENOUGH_SECONDS = 13  # for all tries together. The phone waits for fifteen
TRIES = 2
MOST_EXERCISES = 3
LONGEST = 600  # letters. She is asked for 50 words

SLUGS = {each["slug"] for each in library()["workouts"]}
PARTS = {each["id"] for each in library()["body_parts"]}

Message = dict[str, Any]


def think(question: Question, key: str) -> Answer:
    """Her answer. `Refused`: there is none now, and the phone goes on with its own."""
    messages = _talk(question)
    began = time.monotonic()
    answer = None
    for _ in range(TRIES):
        left = ENOUGH_SECONDS - (time.monotonic() - began)
        answer = _read(_ask(messages, key, left)) if left > 1 else answer
        wrong = _wrong_numbers(answer.say, question) if answer else []
        if answer and not wrong:
            return _in_their_letters(answer, question)
        if answer:
            messages = [
                *messages,
                {"role": "assistant", "content": answer.model_dump_json()},
                {"role": "user", "content": f"(Not above: {', '.join(wrong)}. Say it without.)"},
            ]
    if answer is None:
        raise resting()
    return answer.model_copy(update={"say": ""})  # the phone knows the right numbers


def resting() -> Refused:
    return Refused(503, "resting", "Jessie cannot think right now.")


def _talk(question: Question) -> list[Message]:
    before: list[Message] = []
    for each in question.before:
        before += [
            {"role": "user", "content": each.words},
            {"role": "assistant", "content": each.answer.model_dump_json()},
        ]
    kept = {"type": "ephemeral"}  # a second question soon after it costs less
    return [
        {
            "role": "system",
            "content": [{"type": "text", "text": briefing(), "cache_control": kept}],
        },
        {"role": "system", "content": about(question)},
        *before,
        {"role": "user", "content": question.words},
    ]


def _ask(messages: list[Message], key: str, seconds: float) -> str:
    body = {
        "model": settings.JESSIE_AI,
        "messages": messages,
        "max_completion_tokens": 2000,  # with what it thinks. Far more than she ever needs
        "reasoning_effort": "low",
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "answer", "strict": True, "schema": _shape()},
        },
        "providerOptions": {
            "gateway": {
                "only": [settings.JESSIE_AI.partition("/")[0]],  # the page about privacy names it
                "zeroDataRetention": True,
                "disallowPromptTraining": True,
            }
        },
    }
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    try:
        question = Request(ADDRESS, json.dumps(body).encode(), headers)
        with urlopen(question, timeout=seconds) as answer:  # noqa: S310
            return str(json.load(answer)["choices"][0]["message"]["content"])
    except HTTPError as error:
        log.warning("The AI gateway said %s", error.code)
    except (OSError, HTTPException, ValueError, LookupError, TypeError) as error:
        log.warning("The AI did not answer: %s", type(error).__name__)
    raise resting()


def _shape() -> dict[str, Any]:
    shape = Answer.model_json_schema()
    shape["properties"]["part"]["enum"] = [*sorted(PARTS), "none"]
    return shape | {"additionalProperties": False, "required": list(shape["properties"])}


def _read(said: str) -> Answer | None:
    """What the phone may show of it. None: that was no answer."""
    try:
        answer = Answer.model_validate_json(said)
    except ValidationError:
        return None
    if answer.alarm != "none":
        return Answer(alarm=answer.alarm, topic="none", part="none", exercises=[], say="")
    say = " ".join(re.sub(r"[*#`]", "", answer.say).split())
    if not say or len(say) > LONGEST:
        return None
    exercises = [slug for slug in dict.fromkeys(answer.exercises) if slug in SLUGS]
    part = answer.part if answer.part in PARTS and not exercises else "none"
    return answer.model_copy(
        update={"say": say, "exercises": exercises[:MOST_EXERCISES], "part": part}
    )


def _in_their_letters(answer: Answer, question: Question) -> Answer:
    """She writes Malayalam in its own letters, also to somebody who types it in Latin ones."""
    typed = " ".join([question.words, *(each.words for each in question.before)])
    # "Ok" can be anybody. With the screens in Malayalam they can read it.
    says_little = question.language == "ml" and len(re.findall("[a-z]+", typed.lower())) < 3
    if has_malayalam(typed) or says_little:
        return answer
    return answer.model_copy(update={"say": in_latin(answer.say)})


def _wrong_numbers(say: str, question: Question) -> list[str]:
    """Numbers that nobody has told her: neither the app nor the person."""
    talk = [question.words, *(each.words for each in question.before)]
    known = {"1", "2", "3", *_numbers(" ".join([about(question), *talk]))}
    return [number for number in _numbers(say) if number not in known]


def _numbers(text: str) -> list[str]:
    """Also in the letters of another language, as 1 and ൧."""
    return [str(int(number)) for number in re.findall(r"\d+", text)]
