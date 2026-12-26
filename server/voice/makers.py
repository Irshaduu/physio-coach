"""Who makes the Malayalam clips. VOICE_MAKER in the settings chooses one by its name here."""

import logging
from collections.abc import Callable
from queue import Empty, Queue
from threading import Thread

from django.conf import settings
from gtts import gTTS

from config.problems import Refused

Maker = Callable[[str], bytes]
log = logging.getLogger(__name__)

LIMIT_SECONDS = 8.0  # for everything together


def fake(text: str) -> bytes:
    """A quarter of a second of silence that every phone can play. For tests."""
    frame = b"\xff\xfb\x10\xc4" + bytes(100)
    return frame * 10


def google_translate(text: str) -> bytes:
    """Google's free voice. It speaks long texts in pieces, one request after the other."""
    # This limit is for one request. It ends one that hangs after nobody waits for it any more.
    return b"".join(gTTS(text, lang="ml", timeout=LIMIT_SECONDS).stream())


MAKERS: dict[str, Maker] = {"fake": fake, "gtts": google_translate}


def speak(text: str) -> bytes:
    """The clip, or the problem voice_unavailable, always within LIMIT_SECONDS."""
    made: Queue[bytes] = Queue()
    maker = MAKERS[settings.VOICE_MAKER]

    def work() -> None:
        try:
            made.put(maker(text))
        except Exception as error:  # whatever it is, the phone's own voice takes over
            log.warning("No clip: %r", error)
            made.put(b"")

    # A thread of its own, because nothing else can stop waiting for a maker that never answers.
    Thread(target=work, daemon=True).start()
    try:
        audio = made.get(timeout=LIMIT_SECONDS)
    except Empty:
        log.warning("No clip within %s seconds", LIMIT_SECONDS)
        audio = b""
    if not audio:
        raise Refused(503, "voice_unavailable", "There is no voice for this right now.")
    return audio
