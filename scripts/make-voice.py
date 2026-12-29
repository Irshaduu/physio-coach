#!/usr/bin/env python3
# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["gtts==2.5.4", "numpy==2.6.0", "sherpa-onnx==2.0.4"]
# ///
"""Makes the coach's voice: one folder with sound files for each language, in web/public/voice.

    uv run scripts/make-voice.py          every language
    uv run scripts/make-voice.py en       only one

Run it after changing a line in web/src/voice/lines.ts, or a name or description in the library in
shared/. A file is named after its voice and what it says (see web/src/voice/clips.ts), so only new
texts are made, and files that nothing uses any more are deleted. It needs ffmpeg, Node and the
internet.

Who speaks stands in scripts/voice, one file for each language. One more language is one more file
there, with a function `speak`, and its line in VOICES here and in lines.ts.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from voice import english, malayalam
from voice.sound import RATE, RAW, Sound, ffmpeg, fitted, tidy, to_raw

TOP = Path(__file__).parent.parent
SOUNDS = TOP / "web/public/voice"
LIBRARY = TOP / "shared/library"
VOICES = {"en": english, "ml": malayalam}

KBIT = 40
LONGEST_COUNT = 0.8  # seconds: the next number comes after exactly one
AFTER_A_SENTENCE = 0.35  # seconds of silence, or two sentences sound like one

READ_LINES = """
import { VOICES, counts, sentences } from './web/src/voice/lines.ts';
const of = (language) => ({
  voice: VOICES[language], counts: counts(language), sentences: sentences(language),
});
console.log(JSON.stringify(Object.fromEntries(Object.keys(VOICES).map((it) => [it, of(it)]))));
"""


def file_name(voice: str, text: str) -> str:
    """The same sum as clipFile in web/src/voice/clips.ts."""
    value = 0x811C9DC5
    for byte in f"{voice}: {text}".encode():
        value = (value ^ byte) * 0x01000193 % 2**32
    return f"{value:08x}.mp3"


def finished(sound: Sound, is_count: bool) -> Sound:
    """As it is in the app. A number fits into its second."""
    sound = tidy(sound)
    if not is_count:
        return np.concatenate([sound, np.zeros(int(AFTER_A_SENTENCE * RATE), np.float32)])
    sound = fitted(sound, LONGEST_COUNT)
    if len(sound) / RATE > LONGEST_COUNT:
        raise SystemExit(
            f"A number takes {len(sound) / RATE:.2f} s and does not fit into its second"
        )
    return sound


def save(sound: Sound, path: Path) -> None:
    """Straight into a file: through a pipe the MP3 would not say how long it is."""
    form = ("-map_metadata", "-1", "-b:a", f"{KBIT}k")
    ffmpeg(*RAW, "-i", "pipe:0", *form, str(path), sound=to_raw(sound))


def wanted(language: str) -> tuple[dict[str, str], list[str]]:
    """Every sound of a language: the name of its file and its text. And the counted seconds."""
    node = ["node", "--input-type=module", "--eval", READ_LINES]
    answer = subprocess.run(node, cwd=TOP, check=True, capture_output=True)  # noqa: S603
    said = json.loads(answer.stdout)[language]
    files = [json.loads(path.read_text("utf-8")) for path in sorted(LIBRARY.glob("*.json"))]
    end = "" if language == "en" else f"_{language}"
    exercises = [
        workout[part + end]
        for file in files
        for workout in file.get("workouts", [])
        for part in ("name", "description")
    ]
    texts = [*said["counts"], *said["sentences"], *exercises]
    return {file_name(said["voice"], text): text for text in texts}, said["counts"]


def make(language: str) -> None:
    all_, counts = wanted(language)
    folder = SOUNDS / language
    folder.mkdir(parents=True, exist_ok=True)
    names = {text: name for name, text in all_.items() if not (folder / name).exists()}
    if names:
        for text, sound in VOICES[language].speak(list(names), counts):
            save(finished(sound, text in counts), folder / names[text])
            print(f"{language} {names[text]}  {text}")
    for old in folder.iterdir():
        if old.name not in all_:
            old.unlink()
    size = sum(path.stat().st_size for path in folder.iterdir())
    print(f"{language}: {len(all_)} files, {size / 1024:.0f} KB")


if __name__ == "__main__":
    for language in sys.argv[1:] or VOICES:
        make(language)
