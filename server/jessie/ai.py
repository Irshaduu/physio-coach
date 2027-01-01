"""Asks the AI, and believes only what has been checked.

The question goes to the company whose AI it is, without a name. They delete it within 30 days and
train no AI with it. Nothing of it is kept or logged here.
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

ADDRESS = "https://api.anthropic.com/v1/messages"
VERSION = "2026-10-21"  # of their API
ENOUGH_SECONDS = 13  # for all tries together. The phone waits for fifteen
TRIES = 2
MOST_EXERCISES = 3
LONGEST = 600  # letters. She is asked for 50 words

SLUGS = {each["slug"] for each in library()["workouts"]}
PARTS = {each["id"] for each in library()["body_parts"]}


def think(question: Question) -> Answer:
    """Her answer. `Refused`: there is none now, and the phone goes on with its own."""
    asked = _asked(question)
    began = time.monotonic()
    for _ in range(TRIES):
        left = ENOUGH_SECONDS - (time.monotonic() - began)
        answer = _read(_ask(asked, left)) if left > 1 else None
        if answer:
            return answer
    raise resting()


def resting() -> Refused:
    return Refused(503, "resting", "Jessie cannot think right now.")


def _asked(question: Question) -> dict[str, Any]:
    talk = []
    for each in question.before:
        talk += [
            {"role": "user", "content": each.words},
            {"role": "assistant", "content": each.answer.model_dump_json()},
        ]
    return {
        "model": settings.JESSIE_AI,
        "max_tokens": 2000,  # with what it thinks. Far more than she ever needs
        "system": [
            # They remember it for five minutes: a second question until then costs an eighth.
            {"type": "text", "text": briefing(), "cache_control": {"type": "ephemeral"}},
            {"type": "text", "text": about(question)},
        ],
        "messages": [*talk, {"role": "user", "content": question.words}],
        # Thinking harder was slower, cost more, and brought nothing.
        "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": _shape()}},
    }


def _ask(asked: dict[str, Any], seconds: float) -> str:
    headers = {
        "x-api-key": settings.ANTHROPIC_API_KEY,
        "anthropic-version": VERSION,
        "content-type": "application/json",
    }
    try:
        request = Request(ADDRESS, json.dumps(asked).encode(), headers)
        with urlopen(request, timeout=seconds) as answer:  # noqa: S310
            said = json.load(answer)
        if said["stop_reason"] == "end_turn":  # else it is cut short, or the AI did not want to
            return str([each["text"] for each in said["content"] if each["type"] == "text"][-1])
        log.warning("The AI stopped: %s", said["stop_reason"])
    except HTTPError as error:
        log.warning("The AI said %s", error.code)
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
