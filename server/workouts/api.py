import uuid

from django.db import transaction
from django.http import Http404, HttpResponse
from ninja import File, Router, Status
from ninja.files import UploadedFile

from accounts.limits import count
from accounts.people import SignedIn, lock
from config.problems import answers
from workouts import photos
from workouts.mine import my_list, my_workout, my_workout_or_gone, one, save_list, save_workout
from workouts.schemas import ListChange, ListRow, Workout, WorkoutIn

router = Router()

PHOTOS_PER_HOUR = 30

_PICTURE = {
    "responses": {
        200: {
            "description": "The picture",
            "content": {"image/webp": {"schema": {"type": "string", "format": "binary"}}},
        }
    }
}


@router.put("/workouts/{id}", response=answers(Workout, 404))
def put_workout(request: SignedIn, id: uuid.UUID, data: WorkoutIn) -> Workout:
    """Makes or changes my workout. 404 if the ID is somebody else's."""
    save_workout(request.user, id, data)
    return one(request.user, id)


@router.delete("/workouts/{id}", response=answers(None, 404, status=204))
def delete_workout(request: SignedIn, id: uuid.UUID) -> Status[None]:
    """Deletes my workout, and it leaves my list. Also fine when it was already gone."""
    with transaction.atomic():
        workout = my_workout_or_gone(lock(request.user), id)
        if workout:
            workout.delete()
    return Status(204, None)


@router.post("/workouts/{id}/photo", response=answers(Workout, 404))
def put_photo(request: SignedIn, id: uuid.UUID, file: File[UploadedFile]) -> Workout:
    """POST, not PUT: Django does not read files sent with PUT."""
    my_workout(request.user, id)
    count("photo", request.user.pk, PHOTOS_PER_HOUR)
    image = photos.shrink(file, file.size or 0)
    with transaction.atomic():
        photos.store(my_workout(lock(request.user), id), image)
    return one(request.user, id)


@router.get("/workouts/{id}/photo", response=answers(None, 404), openapi_extra=_PICTURE)
def get_photo(request: SignedIn, id: uuid.UUID) -> HttpResponse:
    image = photos.read(my_workout(request.user, id))
    if image is None:
        raise Http404
    return HttpResponse(image, "image/webp")


@router.delete("/workouts/{id}/photo", response=answers(None, 404, status=204))
def delete_photo(request: SignedIn, id: uuid.UUID) -> Status[None]:
    workout = my_workout_or_gone(request.user, id)
    if workout:
        photos.delete(workout)
    return Status(204, None)


@router.patch("/list", response=answers(list[ListRow]))
def change_list(request: SignedIn, data: ListChange) -> list[ListRow]:
    """My list, as it is on this phone, in order. What another one has done meanwhile stays.

    The answer is the list as it was stored. My own workouts leave it only when they are deleted,
    and ready-made ones only when they are `gone`: missing ones go to the end. Numbers that are not
    `changed` stay as they are here. Rows whose workout does not exist, or is neither mine nor
    ready-made, are skipped.
    """
    save_list(request.user, data.rows, set(data.changed), set(data.gone))
    return my_list(request.user)


@router.put("/list", response=answers(list[ListRow]))
def put_list(request: SignedIn, rows: list[ListRow]) -> list[ListRow]:
    """The same from an older app, which does not say what was done: only my own workouts stay."""
    save_list(request.user, rows)
    return my_list(request.user)
