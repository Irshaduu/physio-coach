import uuid
from typing import Literal

from ninja import Field, Schema

Language = Literal["en", "ml"]
DailyGoal = Literal[1, 2, 3]


class Me(Schema):
    username: str | None  # None for a guest
    name: str
    is_guest: bool
    is_demo: bool
    has_google: bool  # signs in with Google, so Me does not offer it again
    language: Language
    daily_goal: DailyGoal


class GuestIn(Schema):
    id: uuid.UUID
    secret: str = Field(min_length=32, max_length=128)
    language: Language


class GuestOut(Schema):
    me: Me
    created: bool  # True: the server did not know this guest, so the phone sends all it has


class GoogleIn(Schema):
    credential: str = Field(min_length=1, max_length=4096)


class SaveIn(Schema):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=1, max_length=128)  # too weak is its own problem


class SignInIn(Schema):
    username: str = Field(min_length=1, max_length=150)
    password: str = Field(min_length=1, max_length=128)


class MeChange(Schema):
    """Only what is sent changes."""

    name: str | None = Field(None, max_length=60)
    language: Language | None = None
    daily_goal: DailyGoal | None = None
