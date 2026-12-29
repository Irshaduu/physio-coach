"""The Malayalam voice: Google's translator, until there is a better one."""

import time
from collections.abc import Iterator

from voice.sound import RAW, Sound, ffmpeg, to_sound


def google(text: str) -> Sound:
    from gtts import gTTS, gTTSError

    for wait in (5, 20, 60, None):
        try:
            answer = b"".join(gTTS(text, lang="ml", timeout=15).stream())
        except gTTSError:
            if wait is None:
                raise
            time.sleep(wait)
        else:
            time.sleep(0.3)  # it is free, so no hurry
            return to_sound(ffmpeg("-i", "pipe:0", *RAW, "pipe:1", sound=answer))
    raise AssertionError


def speak(texts: list[str], counts: list[str]) -> Iterator[tuple[str, Sound]]:
    for text in texts:
        yield text, google(text if text[-1] in ".!?" else f"{text}.")
