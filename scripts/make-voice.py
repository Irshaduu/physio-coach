#!/usr/bin/env python3
# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["gtts==2.5.4", "numpy==2.6.0", "sherpa-onnx==2.0.4"]
# ///
"""Makes the coach's voice: one folder with sound files for each language, in web/public/voice.

    uv run scripts/make-voice.py          every language
    uv run scripts/make-voice.py en       only one

Run it after changing a line in web/src/voice/lines.ts, or a name or description in shared/library.
A file is named after its voice and what it says (see web/src/voice/clips.ts), so only new texts are
made, and files that nothing uses any more are deleted. It needs ffmpeg, Node and the internet. The
first time it gets the English voice, 350 MB, into the cache folder of this computer.

English is spoken by Kokoro, an open model (Apache 2.0) that runs on this computer. Malayalam comes
from Google's translator until there is a better voice.
"""

import json
import re
import subprocess
import sys
import tarfile
import time
import urllib.request
from collections.abc import Callable
from pathlib import Path

import numpy as np

TOP = Path(__file__).parent.parent
SOUNDS = TOP / "web/public/voice"
LIBRARY = TOP / "shared/library"
CACHE = Path.home() / ".cache/physiocoach"
MODEL = "kokoro-multi-lang-v1_0"
MODEL_ADDRESS = (
    f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{MODEL}.tar.bz2"
)
HEART = 3  # the number of this voice in the model

RATE = 24_000
KBIT = 40
LONGEST_COUNT = 0.8  # seconds: the next number comes after exactly one
AFTER_A_SENTENCE = 0.35  # seconds of silence, or two sentences sound like one
LOUDNESS = 0.09

Sound = np.ndarray
Speaker = Callable[[str], Sound]

READ_LINES = """
import { VOICES, counts, sentences } from './web/src/voice/lines.ts';
const of = (language) => ({
  voice: VOICES[language], counts: counts(language), sentences: sentences(language),
});
console.log(JSON.stringify({ en: of('en'), ml: of('ml') }));
"""


def ffmpeg(*options: str, sound: bytes = b"") -> bytes:
    command = ["ffmpeg", "-y", "-loglevel", "error", *options]
    return subprocess.run(command, input=sound, check=True, capture_output=True).stdout  # noqa: S603


RAW = ("-f", "s16le", "-ar", str(RATE), "-ac", "1")


def to_sound(raw: bytes) -> Sound:
    return np.frombuffer(raw, "<i2").astype(np.float32) / 32768


def to_raw(sound: Sound) -> bytes:
    return (np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes()


SMALL = [
    *["nought", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
    *["eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen"],
    *["eighteen", "nineteen"],
]
TENS = ["-", "-", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def spelled(text: str) -> str:
    """With numbers as words: the English voice leaves digits out without a word of warning."""

    def word(found: re.Match[str]) -> str:
        n = int(found[0])
        if n < len(SMALL):
            return SMALL[n]
        return TENS[n // 10] + (f"-{SMALL[n % 10]}" if n % 10 else "")

    return re.sub(r"\d+", word, text).replace("-", " ")


def new_words(texts: list[str], known: dict[str, str]) -> dict[str, str]:
    """How to say "elbows": the voice knows "elbow", and leaves out every word it does not know."""
    learned = {}
    for word in {word for text in texts for word in re.findall(r"[a-z']+", spelled(text).lower())}:
        stem = re.sub(r"'?s$", "", word)
        if word in known:
            continue
        if stem == word or stem not in known:
            raise SystemExit(f"The English voice does not know the word {word!r}")
        last = known[stem].split()[-1]
        end = "ᵻ z" if last in "szʃʒʧʤ" else "s" if last in "ptkfθ" else "z"
        learned[word] = f"{known[stem]} {end}"
    return learned


def kokoro(texts: list[str]) -> Speaker:
    """The English voice. It works without internet once the model is there."""
    import sherpa_onnx as sherpa

    folder = CACHE / MODEL
    if not folder.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print("Getting the English voice, 350 MB")
        packed = CACHE / f"{MODEL}.tar.bz2"
        urllib.request.urlretrieve(MODEL_ADDRESS, packed)
        with tarfile.open(packed) as files:
            files.extractall(CACHE, filter="data")
        packed.unlink()
    words = folder / "lexicon-us-en.txt"
    known = dict(
        line.split(" ", 1) for line in words.read_text("utf-8").splitlines() if " " in line
    )
    more = CACHE / "more-words.txt"
    lines = [f"{word} {sounds}\n" for word, sounds in new_words(texts, known).items()]
    more.write_text("".join(lines), "utf-8")
    print("New words:", "".join(lines))
    model = sherpa.OfflineTtsKokoroModelConfig(
        model=str(folder / "model.onnx"),
        voices=str(folder / "voices.bin"),
        tokens=str(folder / "tokens.txt"),
        data_dir=str(folder / "espeak-ng-data"),
        lexicon=f"{words},{more}" if lines else str(words),
    )
    config = sherpa.OfflineTtsConfig(sherpa.OfflineTtsModelConfig(kokoro=model, num_threads=2))
    speaker = sherpa.OfflineTts(config)

    def speak(text: str) -> Sound:
        return np.array(speaker.generate(spelled(text), sid=HEART, speed=1.0).samples, np.float32)

    return speak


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


def tidy(sound: Sound) -> Sound:
    """Without the silence at both ends, and as loud as all the others."""
    step = RATE // 100
    parts = len(sound) // step
    level = np.sqrt(np.mean(sound[: parts * step].reshape(parts, step) ** 2, axis=1))
    heard = np.where(level > max(0.003, level.max() * 0.02))[0]
    cut = sound[max(0, heard[0] - 1) * step : (heard[-1] + 3) * step].copy()
    cut[:step] *= np.linspace(0, 1, step)  # a sound that begins at once clicks
    cut[-step:] *= np.linspace(1, 0, step)
    cut *= LOUDNESS / np.sqrt(np.mean(cut[np.abs(cut) > 0.01] ** 2))
    return cut * min(1, 0.95 / np.abs(cut).max())


def fitted(sound: Sound, most: float) -> Sound:
    """A little faster, in the same pitch, when it would be too long."""
    faster = len(sound) / RATE / (most - 0.01)
    if faster <= 1:
        return sound
    raw = ffmpeg(
        *RAW, "-i", "pipe:0", "-af", f"atempo={faster:.3f}", *RAW[:2], "pipe:1", sound=to_raw(sound)
    )
    return tidy(to_sound(raw))


def file_name(voice: str, text: str) -> str:
    """The same sum as clipFile in web/src/voice/clips.ts."""
    value = 0x811C9DC5
    for byte in f"{voice}: {text}".encode():
        value = (value ^ byte) * 0x01000193 % 2**32
    return f"{value:08x}.mp3"


def make(language: str, said: dict, exercises: list[str]) -> None:
    folder = SOUNDS / language
    folder.mkdir(parents=True, exist_ok=True)
    counts = dict.fromkeys(said["counts"])
    wanted = {
        file_name(said["voice"], text): text for text in [*counts, *said["sentences"], *exercises]
    }
    for old in folder.iterdir():
        if old.name not in wanted:
            old.unlink()
    missing = {name: text for name, text in wanted.items() if not (folder / name).exists()}
    speak = google if language == "ml" else kokoro(list(missing.values())) if missing else None
    for name, text in missing.items():
        # A single word needs a full stop, or it sounds like the beginning of a sentence.
        sound = tidy(speak(text if text[-1] in ".!?" else f"{text}."))
        if text in counts:
            sound = fitted(sound, LONGEST_COUNT)
            if len(sound) / RATE > LONGEST_COUNT:
                raise SystemExit(
                    f"{text} takes {len(sound) / RATE:.2f} s and does not fit into its second"
                )
        else:
            sound = np.concatenate([sound, np.zeros(int(AFTER_A_SENTENCE * RATE), np.float32)])
        # Straight into a file: through a pipe the MP3 would not say how long it is.
        ffmpeg(
            *RAW,
            "-i",
            "pipe:0",
            "-map_metadata",
            "-1",
            "-b:a",
            f"{KBIT}k",
            str(folder / name),
            sound=to_raw(sound),
        )
        print(f"{language} {name} {len(sound) / RATE:5.2f} s  {text}")
    size = sum(path.stat().st_size for path in folder.iterdir())
    print(f"{language}: {len(wanted)} files, {size / 1024:.0f} KB")


def main() -> None:
    node = ["node", "--input-type=module", "--eval", READ_LINES]
    answer = subprocess.run(node, cwd=TOP, check=True, capture_output=True)  # noqa: S603
    files = [json.loads(path.read_text("utf-8")) for path in sorted(LIBRARY.glob("*.json"))]
    workouts = [workout for file in files for workout in file.get("workouts", [])]
    for language, said in json.loads(answer.stdout).items():
        if sys.argv[1:] and language not in sys.argv[1:]:
            continue
        end = "" if language == "en" else f"_{language}"
        make(
            language,
            said,
            [workout[part + end] for workout in workouts for part in ("name", "description")],
        )


if __name__ == "__main__":
    main()
