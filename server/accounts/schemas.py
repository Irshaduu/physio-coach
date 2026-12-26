import uuid
from typing import Literal

from ninja import Field, Schema

from config.text import Text

Language = Literal["en", "ml"]
DailyGoal = Literal[1, 2, 3]


class Me(Schema):
    id: int  # tells two people apart: not everybody has a username
    username: str | None  # None for a guest, and for an account with only Google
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
    created: bool  # True: the server has nothing of this guest, so the phone sends all it has


class DemoIn(Schema):
    utc_offset_minutes: int = Field(ge=-840, le=840)  # so that "today" is the visitor's


class GoogleIn(Schema):
    credential: str = Field(min_length=1, max_length=4096)


class SaveIn(Schema):
    username: Text = Field(min_length=3, max_length=30)
    password: str = Field(min_length=1, max_length=128)  # too weak is its own problem


class SignInIn(Schema):
    username: Text = Field(min_length=1, max_length=150)
    password: str = Field(min_length=1, max_length=128)


class MeChange(Schema):
    """Only what is sent changes."""

    name: Text | None = Field(None, max_length=60)
    language: Language | None = None
    daily_goal: DailyGoal | None = None
