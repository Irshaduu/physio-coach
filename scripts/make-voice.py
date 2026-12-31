#!/usr/bin/env python3
# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["gtts==2.5.4", "numpy==2.6.0", "sherpa-onnx==2.0.4"]
# ///
"""Makes the coach's voice: one folder with sound files for each language, in web/public/voice.

    uv run scripts/make-voice.py          every language
    uv run scripts/make-voice.py en       only one

Run it after changing a line in web/src/text/<language>/coach.ts, or the name or description of
an exercise: in shared/library/ in English, in web/src/text/<language>/library/ in the others. A
file is named after its voice and what it says (see web/src/voice/clips.ts), so only new texts are
made, and files that nothing uses any more are deleted. It needs ffmpeg, Node and the internet.

Who speaks stands in scripts/voice, one file for each language, such as ml.py. One more language is
one more file there, with a function `speak`. The name of the voice stands in its coach.ts.
"""

import json
import subprocess
import sys
from importlib import import_module
from pathlib import Path

import numpy as np
from voice.sound import RATE, RAW, Sound, ffmpeg, fitted, tidy, to_raw

TOP = Path(__file__).parent.parent
SOUNDS = TOP / "web/public/voice"
TEXTS = TOP / "web/src/text"
LIBRARY = TOP / "shared/library"
LANGUAGES = sorted(path.parent.name for path in TEXTS.glob("*/coach.ts"))

KBIT = 40
LONGEST_COUNT = 0.8  # seconds: the next number comes after exactly one
AFTER_A_SENTENCE = 0.35  # seconds of silence, or two sentences sound like one

READ_LINES = """
import {{ counts, sentences }} from './web/src/voice/lines.ts';
import {{ coach }} from './web/src/text/{language}/coach.ts';
const said = {{ voice: coach.voice, counts: counts(coach), sentences: sentences(coach) }};
console.log(JSON.stringify(said));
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


def exercises(language: str) -> list[str]:
    """Their names and descriptions. Those in English are in the library itself."""
    folder = LIBRARY if language == "en" else TEXTS / language / "library"
    files = [json.loads(p.read_text("utf-8")) for p in folder.glob("*.json") if p.stem != "index"]
    all_ = [each for file in files for each in file.get("workouts", file.values())]
    return [each[part] for each in all_ for part in ("name", "description")]


def wanted(language: str) -> tuple[dict[str, str], list[str]]:
    """Every sound of a language: the name of its file and its text. And the counted seconds."""
    node = ["node", "--input-type=module", "--eval", READ_LINES.format(language=language)]
    answer = subprocess.run(node, cwd=TOP, check=True, capture_output=True)  # noqa: S603
    said = json.loads(answer.stdout)
    texts = [*said["counts"], *said["sentences"], *exercises(language)]
    return {file_name(said["voice"], text): text for text in texts}, said["counts"]


def make(language: str) -> None:
    all_, counts = wanted(language)
    folder = SOUNDS / language
    folder.mkdir(parents=True, exist_ok=True)
    names = {text: name for name, text in all_.items() if not (folder / name).exists()}
    if names:
        speak = import_module(f"voice.{language}").speak
        for text, sound in speak(list(names), counts):
            save(finished(sound, text in counts), folder / names[text])
            print(f"{language} {names[text]}  {text}")
    for old in folder.iterdir():
        if old.name not in all_:
            old.unlink()
    size = sum(path.stat().st_size for path in folder.iterdir())
    print(f"{language}: {len(all_)} files, {size / 1024:.0f} KB")


if __name__ == "__main__":
    for language in sys.argv[1:] or LANGUAGES:
        make(language)
