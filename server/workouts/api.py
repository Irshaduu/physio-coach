import uuid

from django.http import HttpRequest, HttpResponse
from ninja import File, Router, Status
from ninja.files import UploadedFile

from config.problems import NotBuilt, answers
from workouts.schemas import ListRow, Workout, WorkoutIn

router = Router()

_PICTURE = {
    "responses": {
        200: {
            "description": "The picture",
            "content": {"image/webp": {"schema": {"type": "string", "format": "binary"}}},
        }
    }
}


@router.put("/workouts/{id}", response=answers(Workout, 404))
def put_workout(request: HttpRequest, id: uuid.UUID, data: WorkoutIn) -> Workout:
    """Makes or changes my workout. 404 if the ID is somebody else's."""
    raise NotBuilt


@router.delete("/workouts/{id}", response=answers(None, status=204))
def delete_workout(request: HttpRequest, id: uuid.UUID) -> Status[None]:
    """Deletes my workout, and it leaves my list. Also fine when it was already gone."""
    raise NotBuilt


@router.post("/workouts/{id}/photo", response=answers(Workout, 404))
def put_photo(request: HttpRequest, id: uuid.UUID, file: File[UploadedFile]) -> Workout:
    """POST, not PUT: Django does not read files sent with PUT."""
    raise NotBuilt


@router.get("/workouts/{id}/photo", response=answers(None, 404), openapi_extra=_PICTURE)
def get_photo(request: HttpRequest, id: uuid.UUID) -> HttpResponse:
    raise NotBuilt


@router.delete("/workouts/{id}/photo", response=answers(None, status=204))
def delete_photo(request: HttpRequest, id: uuid.UUID) -> Status[None]:
    raise NotBuilt


@router.put("/list", response=answers(list[ListRow]))
def put_list(request: HttpRequest, rows: list[ListRow]) -> list[ListRow]:
    """My whole list, in order. The answer is the list as it was stored.

    All my own workouts always stay in it: missing ones go to the end. Rows whose workout does not
    exist, or is neither mine nor ready-made, are skipped.
    """
    raise NotBuilt
