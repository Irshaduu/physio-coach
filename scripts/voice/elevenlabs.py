"""A voice of ElevenLabs. It needs a key of a paid plan in ELEVENLABS_API_KEY.

Every character costs one credit, with a Turbo model half of one. All texts of a language together have
about 18,000, so change them all at once. A sound that is there is never made again.
"""

import json
import os
import re
import time
import urllib.error
import urllib.request
from collections.abc import Iterator
from dataclasses import dataclass

from voice.sound import RATE, Sound, in_parts, to_sound

SARAH = "EXAVITQu4vr4xnSDxMaL"
ADDRESS = "https://api.elevenlabs.io/v1/text-to-speech"
SETTINGS = {"stability": 0.6, "similarity_boost": 0.8}


@dataclass(frozen=True)
class Voice:
    """Sarah in one language."""

    language: str
    model: str
    numbered: str
    """Which texts have the same words with another number, as "Exercise 3." and "The third one."."""

    def rows(self, texts: list[str], counts: list[str]) -> list[list[str]]:
        """Numbers are spoken ten at a time: one by one, each would have a melody of its own."""
        rows: dict[str, list[list[str]]] = {}
        for text in texts:
            kind = "count" if text in counts else re.sub(self.numbered, "#", text)
            all_ = rows.setdefault(kind, [[]])
            if len(all_[-1]) == 10:
                all_.append([])
            all_[-1].append(text)
        return [row for all_ in rows.values() for row in all_]

    def ask(self, text: str, seed: int = 1) -> bytes:
        """One question to ElevenLabs. When it is busy, again a little later."""
        key = os.environ.get("ELEVENLABS_API_KEY")
        if not key:
            raise SystemExit("This voice needs a key of elevenlabs.io in ELEVENLABS_API_KEY")
        body = {"text": text, "model_id": self.model, "language_code": self.language}
        question = urllib.request.Request(  # noqa: S310
            f"{ADDRESS}/{SARAH}?output_format=pcm_{RATE}",
            json.dumps({**body, "seed": seed, "voice_settings": SETTINGS}).encode(),
            {"xi-api-key": key, "Content-Type": "application/json"},
        )
        for wait in (3, 10, 20, 40, 60, None):
            try:
                with urllib.request.urlopen(question, timeout=120) as answer:  # noqa: S310
                    return answer.read()
            except urllib.error.HTTPError as problem:
                if wait is None or problem.code not in (429, 500, 502, 503, 504):
                    words = problem.read().decode(errors="replace")
                    raise SystemExit(f"ElevenLabs says {problem.code}: {words[:300]}") from None
            except OSError:  # the line broke
                if wait is None:
                    raise
            time.sleep(wait)
        raise AssertionError

    def speak(self, texts: list[str], counts: list[str]) -> Iterator[tuple[str, Sound]]:
        for row in self.rows(texts, counts):
            for seed in (1, 2, 3):
                parts = in_parts(to_sound(self.ask(written(row, counts), seed)), len(row))
                if parts:
                    break
            else:
                raise SystemExit(f"It is not clear where one word ends and the next begins: {row}")
            yield from zip(row, parts, strict=True)


def written(row: list[str], counts: list[str]) -> str:
    """What the voice reads. Nobody knows how a foreign voice says "3", so it gets the word, and
    `counts` begin with one to twenty. A word without a full stop sounds as if more would come."""
    words = [re.sub(r"\d+", lambda found: counts[int(found[0]) - 1], text) for text in row]
    return " ".join(word if word[-1] in ".!?" else f"{word}." for word in words)
