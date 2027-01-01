"""Pictures of people's own workouts.

Nothing else touches their bytes, so they can move to another place by changing only this file.
"""

import io
import secrets
from typing import IO

from PIL import Image, ImageOps

from config.problems import TOO_LARGE, Refused
from workouts.models import Workout, WorkoutPhoto

MAX_BYTES = 4 * 1024 * 1024
MAX_PIXELS = 20_000_000
LONGEST_SIDE = 1280
MAX_PASSES = 100


def shrink(upload: IO[bytes], size: int) -> bytes:
    """The picture as a small WebP, without the place, time and camera that phones write into it."""
    if size > MAX_BYTES:
        raise _too_large()
    try:
        # A JPEG may be drawn in many passes, one over the other. Cameras use about ten; thousands
        # of them would keep the server busy for minutes.
        if upload.read().count(b"\xff\xda") > MAX_PASSES:
            raise ValueError("Too many passes")
        upload.seek(0)
        # Reads only the start of the file. A small file can hold a picture that fills the memory.
        image: Image.Image = Image.open(upload, formats=["JPEG", "PNG", "WEBP"])
        if image.width * image.height > MAX_PIXELS:
            raise _too_large()
        if image.mode.startswith("I;16"):  # grey with 65,536 shades. WebP knows 256
            image = image.point(lambda shade: shade / 256).convert("L")
        image.thumbnail((LONGEST_SIDE, LONGEST_SIDE))
        image = ImageOps.exif_transpose(image)  # phones store many pictures lying on their side
        image = image.convert("RGBA" if image.has_transparency_data else "RGB")
        small = io.BytesIO()
        image.save(small, "WEBP", quality=80, exif=b"", xmp=b"")
    except Image.DecompressionBombError as error:
        raise _too_large() from error
    except Refused:
        raise
    except Exception as error:  # a broken file can fail in many ways
        raise Refused(422, "not_a_photo", "This is not a picture we can read.", "file") from error
    return small.getvalue()


def _too_large() -> Refused:
    return Refused(413, TOO_LARGE.code, TOO_LARGE.detail, "file")


def store(workout: Workout, image: bytes) -> None:
    # A number this workout never had, also when its last picture was deleted before.
    version = secrets.randbelow(2**31 - 1) + 1
    WorkoutPhoto.objects.update_or_create(
        workout=workout, defaults={"image": image, "version": version}
    )


def read(workout: Workout) -> bytes | None:
    image = WorkoutPhoto.objects.filter(workout=workout).values_list("image", flat=True).first()
    return None if image is None else bytes(image)


def delete(workout: Workout) -> None:
    WorkoutPhoto.objects.filter(workout=workout).delete()
