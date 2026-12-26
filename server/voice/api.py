import uuid
from typing import Literal

from django.http import HttpRequest, HttpResponse
from ninja import Router

from config.problems import NotBuilt, answers

router = Router()

_SOUND = {
    "responses": {
        200: {
            "description": "The clip",
            "content": {"audio/mpeg": {"schema": {"type": "string", "format": "binary"}}},
        }
    }
}


@router.get("/workouts/{id}/voice/{part}", response=answers(None, 404, 503), openapi_extra=_SOUND)
def workout_voice(
    request: HttpRequest, id: uuid.UUID, part: Literal["name", "description"]
) -> HttpResponse:
    """My workout's name or description, spoken in Malayalam. Made on the first request."""
    raise NotBuilt


@router.get("/me/voice", response=answers(None, 404, 503), openapi_extra=_SOUND)
def my_voice(request: HttpRequest) -> HttpResponse:
    """My name, spoken in Malayalam. 404 if I have not given one."""
    raise NotBuilt
