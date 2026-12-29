"""The English voice: "Heart" of Kokoro, an open model (Apache 2.0) that runs on this computer.

The first time it fetches the model, 350 MB, into the cache folder. After that it needs no internet.
"""

import re
import tarfile
import urllib.request
from collections.abc import Callable, Iterator
from pathlib import Path

import numpy as np
from voice.sound import Sound

CACHE = Path.home() / ".cache/physiocoach"
MODEL = "kokoro-multi-lang-v1_0"
MODEL_ADDRESS = (
    f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{MODEL}.tar.bz2"
)
HEART = 3  # the number of this voice in the model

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


def kokoro(texts: list[str]) -> Callable[[str], Sound]:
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

    def say(text: str) -> Sound:
        return np.array(speaker.generate(spelled(text), sid=HEART, speed=1.0).samples, np.float32)

    return say


def speak(texts: list[str], counts: list[str]) -> Iterator[tuple[str, Sound]]:
    say = kokoro(texts)
    for text in texts:
        # A single word needs a full stop, or it sounds like the beginning of a sentence.
        yield text, say(text if text[-1] in ".!?" else f"{text}.")
