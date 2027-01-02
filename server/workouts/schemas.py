import uuid

from ninja import Field, Schema

from config.text import Text
from workouts.models import DESCRIPTION_LENGTH, HOLD_SECONDS, NAME_LENGTH, REPS, REST_SECONDS


class Numbers(Schema):
    """How a workout is done. With `both_sides`, all `reps` on one side, then all on the other."""

    reps: int = Field(ge=REPS[0], le=REPS[1])
    hold_seconds: int = Field(ge=HOLD_SECONDS[0], le=HOLD_SECONDS[1])
    rest_seconds: int = Field(ge=REST_SECONDS[0], le=REST_SECONDS[1])
    both_sides: bool = False  # an older phone does not say it


class WorkoutIn(Schema):
    """What is not sent becomes empty. So does a body part that the server does not know."""

    name: Text = Field(min_length=1, max_length=NAME_LENGTH)
    description: Text = Field("", max_length=DESCRIPTION_LENGTH)
    # The default is said twice, because Ninja leaves a None out of the contract. With it, the
    # phone's types notice when somebody forgets the body part, and so empties it.
    body_part: Text | None = Field(None, json_schema_extra={"default": None})


class Workout(Schema):
    id: uuid.UUID
    mine: bool
    name: str
    description: str
    body_part: str | None
    photo_url: str | None
    suggested: Numbers | None  # ready-made ones only


class ListRow(Numbers):
    """A row of my list. Its place in the array is its place in the list."""

    workout_id: uuid.UUID


class ListChange(Schema):
    """My list, and what was done with it on this phone. The rest may be different elsewhere."""

    rows: list[ListRow]
    added: list[uuid.UUID]
    changed: list[uuid.UUID]  # they have other numbers
    gone: list[uuid.UUID]
    moved: bool  # into another order
