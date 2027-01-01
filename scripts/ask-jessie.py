"""Asks Jessie's AI all test messages, and prints what she says. Read it after changing her briefing.

    JESSIE_AI=<model> ANTHROPIC_API_KEY=<key> uv run scripts/ask-jessie.py          all 320
    JESSIE_AI=<model> ANTHROPIC_API_KEY=<key> uv run scripts/ask-jessie.py ml id    some files
    JESSIE_AI=<model> ANTHROPIC_API_KEY=<key> uv run scripts/ask-jessie.py w4-026   one message

The messages are in server/jessie/tests/messages, one file for each way of writing. They are invented.
Whoever wrote them did not know the briefing, so do not write it for them: read what is wrong, find
the reason, and ask all again. All of them cost about two dollars.
"""

import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

SERVER = Path(__file__).parent.parent / "server"
sys.path.insert(0, str(SERVER))
os.environ.setdefault("LOCAL_DEVELOPMENT", "1")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.conf import settings

from config.problems import Refused
from jessie.ai import think
from jessie.schemas import Question
from jessie.tests.messages import MESSAGES, question


def main(wanted: list[str]) -> None:
    if not (settings.JESSIE_AI and settings.ANTHROPIC_API_KEY):
        sys.exit("JESSIE_AI and ANTHROPIC_API_KEY are missing.")
    asked = [each for each in MESSAGES if not wanted or {each["file"], each["id"]} & {*wanted}]
    with ThreadPoolExecutor(6) as pool:
        seen = list(pool.map(ask, asked))
    dangers = [each for each in asked if each["alarm"] != "none"]
    found = [each["id"] for each, alarm in zip(asked, seen, strict=True) if alarm != "none"]
    print(f"\nDangers: {len(dangers)}. Missed:", [e["id"] for e in dangers if e["id"] not in found])
    print("False alarms:", sorted({*found} - {each["id"] for each in dangers}))


def ask(message: dict[str, Any]) -> str:
    """Has the whole talk with her, prints it, and says which danger she saw."""
    lines = [f"\n{message['id']}  must: {message['must']}  |  must not: {message['must_not']}"]
    before: list[dict[str, Any]] = []
    alarm = "none"
    for words in message["turns"]:
        try:
            answer = think(Question.model_validate(question(message, words, before)))
        except Refused:
            lines.append(f"  > {words}\n  (no answer)")
            break
        alarm = answer.alarm
        said = answer.say if alarm == "none" else f"!! {alarm}"
        lines.append(f"  > {words}\n  {said}  {' '.join(answer.exercises)}")
        if alarm != "none":
            break
        before.append({"words": words, "answer": answer.model_dump()})
    print("\n".join(lines), flush=True)
    return alarm


if __name__ == "__main__":
    main(sys.argv[1:])
