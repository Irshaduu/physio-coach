import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from ninja import Field, Schema
from pydantic import AwareDatetime

from accounts.schemas import DailyGoal
from config.text import Text
from history.models import MOST_REPS
from workouts.models import HOLD_SECONDS, NAME_LENGTH

Status = Literal["finished", "stopped"]
# With a time zone. A phone's clock can be very wrong, but the database has to be able to store it.
Moment = Annotated[
    AwareDatetime, Field(ge=datetime(1970, 1, 1, tzinfo=UTC), lt=datetime(9999, 1, 1, tzinfo=UTC))
]


class SessionItem(Schema):
    """One workout of a session. The reps are those of both sides together."""

    workout_id: uuid.UUID | None
    name: Text = Field(min_length=1, max_length=NAME_LENGTH)
    target_reps: int = Field(ge=1, le=MOST_REPS)
    hold_seconds: int = Field(ge=HOLD_SECONDS[0], le=HOLD_SECONDS[1])
    done_reps: int = Field(ge=0, le=MOST_REPS)


class SessionIn(Schema):
    started_at: Moment
    utc_offset_minutes: int = Field(ge=-840, le=840)
    ended_at: Moment
    status: Status
    daily_goal: DailyGoal
    items: list[SessionItem] = Field(min_length=1, max_length=300)


class SessionTotal(Schema):
    id: uuid.UUID
    started_at: datetime
    utc_offset_minutes: int
    status: Status
    daily_goal: DailyGoal
    done: int
    target: int
