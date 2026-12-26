import uuid
from datetime import datetime
from typing import Literal

from ninja import Field, Schema

from accounts.schemas import DailyGoal
from workouts.models import HOLD_SECONDS, NAME_LENGTH, REPS

Status = Literal["finished", "stopped"]


class SessionItem(Schema):
    workout_id: uuid.UUID | None
    name: str = Field(min_length=1, max_length=NAME_LENGTH)
    target_reps: int = Field(ge=REPS[0], le=REPS[1])
    hold_seconds: int = Field(ge=HOLD_SECONDS[0], le=HOLD_SECONDS[1])
    done_reps: int = Field(ge=0, le=REPS[1])


class SessionIn(Schema):
    started_at: datetime
    utc_offset_minutes: int = Field(ge=-840, le=840)
    ended_at: datetime
    status: Status
    daily_goal: DailyGoal
    items: list[SessionItem] = Field(min_length=1, max_length=200)


class SessionTotal(Schema):
    id: uuid.UUID
    started_at: datetime
    utc_offset_minutes: int
    status: Status
    daily_goal: DailyGoal
    done: int
    target: int
