"""Asks the AI, and believes only what has been checked.

The question goes through Vercel's AI Gateway to a company that runs the model. Each request says
that nobody may keep it or learn from it. Nothing of it is kept or logged here either. When one
company is down, the gateway takes another one that runs the same model and keeps nothing.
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
    for _ in range(TRIES):
        left = ENOUGH_SECONDS - (time.monotonic() - began)
        answer = _read(_ask(messages, key, left)) if left > 1 else None
        if answer:
            return answer
    raise resting()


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
        "providerOptions": {"gateway": {"zeroDataRetention": True, "disallowPromptTraining": True}},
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
    return ""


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
        return Answer(
            alarm=answer.alarm, topic="none", part="none", exercises=[], language="", say=""
        )
    say = " ".join(re.sub(r"[*#`]", "", answer.say).split())
    if not say or len(say) > LONGEST:
        return None
    exercises = [slug for slug in dict.fromkeys(answer.exercises) if slug in SLUGS]
    part = answer.part if answer.part in PARTS and not exercises else "none"
    return answer.model_copy(
        update={"say": say, "exercises": exercises[:MOST_EXERCISES], "part": part}
    )
