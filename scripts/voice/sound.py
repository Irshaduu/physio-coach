"""What every voice needs: sounds as numbers, without silence at the ends, and all equally loud."""

import itertools
import subprocess

import numpy as np

RATE = 24_000
LOUDNESS = 0.09
Sound = np.ndarray

RAW = ("-f", "s16le", "-ar", str(RATE), "-ac", "1")


def ffmpeg(*options: str, sound: bytes = b"") -> bytes:
    command = ["ffmpeg", "-y", "-loglevel", "error", *options]
    return subprocess.run(command, input=sound, check=True, capture_output=True).stdout  # noqa: S603


def to_sound(raw: bytes) -> Sound:
    return np.frombuffer(raw, "<i2").astype(np.float32) / 32768


def to_raw(sound: Sound) -> bytes:
    return (np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes()


def levels(sound: Sound) -> tuple[np.ndarray, int]:
    """How loud each hundredth of a second is, and how many numbers that is."""
    step = RATE // 100
    parts = len(sound) // step
    return np.sqrt(np.mean(sound[: parts * step].reshape(parts, step) ** 2, axis=1)), step


def tidy(sound: Sound) -> Sound:
    """Without the silence at both ends, and as loud as all the others."""
    level, step = levels(sound)
    heard = np.where(level > max(0.003, level.max() * 0.02))[0]
    cut = sound[max(0, heard[0] - 1) * step : (heard[-1] + 3) * step].copy()
    cut[:step] *= np.linspace(0, 1, step)  # a sound that begins at once clicks
    cut[-step:] *= np.linspace(1, 0, step)
    cut *= LOUDNESS / np.sqrt(np.mean(cut[np.abs(cut) > 0.01] ** 2))
    return cut * min(1, 0.95 / np.abs(cut).max())


def fitted(sound: Sound, most: float) -> Sound:
    """A little faster, in the same pitch, when it would be too long."""
    result, faster = sound, 1.0
    while len(result) / RATE > most:
        faster *= len(result) / RATE / (most - 0.01)
        speed = ("-af", f"atempo={faster:.3f}")
        raw = ffmpeg(*RAW, "-i", "pipe:0", *speed, *RAW[:2], "pipe:1", sound=to_raw(sound))
        result = tidy(to_sound(raw))
    return result


def in_parts(sound: Sound, many: int) -> list[Sound] | None:
    """Several words spoken in one breath, cut at the longest silences. None: not clear where."""
    if many == 1:
        return [sound]
    level, step = levels(sound)
    loud = np.where(level > max(0.003, level.max() * 0.03))[0]
    gaps = sorted(
        ((int(b - a), int(a + b) // 2) for a, b in itertools.pairwise(loud) if b - a > 4),
        reverse=True,
    )
    # Some words have a silence inside, too. It has to be much shorter than those between them.
    if len(gaps) < many - 1 or (len(gaps) >= many and gaps[many - 2][0] < 1.4 * gaps[many - 1][0]):
        return None
    middles = sorted(middle * step for _, middle in gaps[: many - 1])
    return [sound[a:b] for a, b in zip([0, *middles], [*middles, len(sound)], strict=True)]
