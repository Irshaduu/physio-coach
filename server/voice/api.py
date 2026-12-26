import uuid
from typing import Literal

from django.http import HttpResponse
from ninja import Router

from accounts.people import SignedIn
from config.problems import answers
from voice.clips import person_clip, workout_clip
from workouts.mine import my_workout

router = Router()

_SOUND = {
    "responses": {
        200: {
            "description": "The clip",
            "content": {"audio/mpeg": {"schema": {"type": "string", "format": "binary"}}},
        }
    }
}


def _sound(audio: bytes) -> HttpResponse:
    # The phone keeps it in its own tables.
    return HttpResponse(audio, "audio/mpeg", headers={"Cache-Control": "private, no-store"})


@router.get("/workouts/{id}/voice/{part}", response=answers(None, 404, 503), openapi_extra=_SOUND)
def workout_voice(
    request: SignedIn, id: uuid.UUID, part: Literal["name", "description"]
) -> HttpResponse:
    """My workout's name or description, spoken in Malayalam. Made on the first request."""
    return _sound(workout_clip(request.user, my_workout(request.user, id), part))


@router.get("/me/voice", response=answers(None, 404, 503), openapi_extra=_SOUND)
def my_voice(request: SignedIn) -> HttpResponse:
    """My name, spoken in Malayalam. 404 if I have not given one."""
    return _sound(person_clip(request.user))
