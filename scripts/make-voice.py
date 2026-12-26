#!/usr/bin/env python3
"""Makes the Malayalam sound files in web/public/voice/ml, with Google's voice.

    uv run scripts/make-voice.py

Run it after changing a Malayalam text in web/src/voice/lines.ts or shared/library.json. A file is
named after what it says (see web/src/voice/clips.ts), so only new texts are made, and files that
nothing uses any more are deleted.
"""

import json
import subprocess
import time
from pathlib import Path

from gtts import gTTS, gTTSError

TOP = Path(__file__).parent.parent
SOUNDS = TOP / "web/public/voice/ml"
READ_LINES = """
import { lines, numbers } from './web/src/voice/lines.ts';
const said = Object.values(lines).map((line) => line.ml);
console.log(JSON.stringify([...said, ...numbers.map(String)]));
"""


def texts() -> list[str]:
    node = ["node", "--input-type=module", "--eval", READ_LINES]
    answer = subprocess.run(node, cwd=TOP, check=True, capture_output=True)  # noqa: S603
    fixed = json.loads(answer.stdout)
    workouts = json.loads((TOP / "shared/library.json").read_text(encoding="utf-8"))["workouts"]
    return fixed + [workout[part] for workout in workouts for part in ("name_ml", "description_ml")]


def file_name(text: str) -> str:
    """The same sum as clipFile in web/src/voice/clips.ts."""
    value = 0x811C9DC5
    for byte in text.encode():
        value = (value ^ byte) * 0x01000193 % 2**32
    return f"{value:08x}.mp3"


def make(text: str, path: Path) -> None:
    for wait in (5, 20, None):
        try:
            sound = b"".join(gTTS(text, lang="ml", timeout=15).stream())
        except gTTSError:
            if wait is None:
                raise
            time.sleep(wait)
        else:
            path.write_bytes(sound)
            return


def main() -> None:
    SOUNDS.mkdir(parents=True, exist_ok=True)
    wanted = {file_name(text): text for text in texts()}
    for old in SOUNDS.iterdir():
        if old.name not in wanted:
            old.unlink()
    for name, text in wanted.items():
        if not (SOUNDS / name).exists():
            print(name, text)
            make(text, SOUNDS / name)
            time.sleep(0.5)
    size = sum(path.stat().st_size for path in SOUNDS.iterdir())
    print(f"{len(wanted)} files, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
