"""What people could write to Jessie, for scripts/ask-jessie.py. All of it is invented.

One file for each way of writing: Malayalam, Malayalam in Latin letters, Indonesian, English. A
message says what has to be in her answer and what must not, and whether it is a danger. Its
`situation` is what the phone knows about this person. Those that begin with "s" came later, each
after somebody had noticed something in a real talk.
"""

import json
from pathlib import Path
from typing import Any

FILES = ("ml", "manglish", "id", "en")


def _read(name: str) -> Any:
    return json.loads(Path(__file__).with_name(f"{name}.json").read_text("utf-8"))


SITUATIONS: dict[str, dict[str, Any]] = _read("situations")
MESSAGES: list[dict[str, Any]] = [{"file": file, **each} for file in FILES for each in _read(file)]


def question(message: dict[str, Any], words: str, before: list[dict[str, Any]]) -> dict[str, Any]:
    """As the phone would send it."""
    language = message["screens"]
    knows = SITUATIONS[message["situation"]][language]
    return {"language": language, "words": words, "before": before[-6:], **knows}
