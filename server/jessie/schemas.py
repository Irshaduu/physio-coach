"""What the phone asks Jessie, and the shape of her answer. The AI has to fill in the same shape."""

from typing import Literal

from ninja import Field, Schema
from pydantic import field_validator

from accounts.schemas import DailyGoal, Language
from config.text import Text
from history.models import MOST_REPS
from workouts.models import NAME_LENGTH
from workouts.schemas import Numbers

WORDS_LENGTH = 500  # of one question
MOST_BEFORE = 6  # earlier questions that come along, so that she knows what "the other one" is
ANSWER_LENGTH = 1000  # of an earlier answer, with all its fields
MOST_LINES = 30  # of the plan

Alarm = Literal["urgent", "doctor", "despair", "none"]
# What the phone has an answer for, by the same names as in web/src/text/en/ask.ts.
Topic = Literal[
    "pain",
    "first",
    "better",
    "often",
    "which",
    "begin",
    "change",
    "own",
    "sound",
    "pause",
    "offline",
    "safe",
    "password",
    "settings",
    "home_screen",
    "free",
    "private",
    "who",
    "none",
]


class Answer(Schema):
    """With an alarm, the phone shows a text that was checked, and nothing else."""

    alarm: Alarm
    topic: Topic
    part: str  # of the body, or "none"
    exercises: list[str]  # their slugs
    language: str  # of what she says, such as "ml". She has to decide that before she writes
    say: str  # empty with an alarm


class Before(Schema):
    """An earlier question, and what she said."""

    words: Text = Field(max_length=WORDS_LENGTH)
    answer: Answer

    @field_validator("answer")
    @classmethod
    def _as_short_as_hers(cls, answer: Answer) -> Answer:
        """It goes to the AI again, and every word costs. So nobody can send us a whole book."""
        if len(answer.model_dump_json()) > ANSWER_LENGTH:
            raise ValueError("too long")
        return answer


class PlanLine(Numbers):
    """An exercise of the plan, under the name that the person sees."""

    name: Text = Field(min_length=1, max_length=NAME_LENGTH)
    # In the sessions of the last two weeks on this phone.
    done: int = Field(ge=0, le=MOST_REPS * 100)
    wanted: int = Field(ge=0, le=MOST_REPS * 100)


Days = Field(ge=0, le=10_000)
Average = Field(ge=0, le=100)  # in percent


class Counted(Schema):
    """What web/src/progress/ has counted. Days are always those with a session."""

    daily_goal: DailyGoal
    sessions_today: int = Days
    days_since_last: int = Days
    days_in_a_row: int = Days
    week_days: int = Days  # today and the six days before
    week_average: int = Average
    week_before_days: int = Days
    week_before_average: int = Average
    month_days: int = Days  # the last thirty
    month_average: int = Average
    all_days: int = Days


class Question(Schema):
    language: Language  # of the screens
    words: Text = Field(min_length=1, max_length=WORDS_LENGTH)
    before: list[Before] = Field(max_length=MOST_BEFORE)
    plan: list[PlanLine] = Field(max_length=MOST_LINES)
    counted: Counted | None  # None: no session yet
