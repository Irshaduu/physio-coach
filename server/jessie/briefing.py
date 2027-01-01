"""What the AI is told: who Jessie is (briefing.md), the exercises, and what the app has counted."""

from functools import cache
from pathlib import Path

from jessie.schemas import Counted, PlanLine, Question
from workouts.library import library

LANGUAGES = {"en": "English", "ml": "Malayalam", "id": "Indonesian"}


@cache
def briefing() -> str:
    """The same for everybody, to the letter: then a second question soon after it costs less."""
    return f"{Path(__file__).with_suffix('.md').read_text(encoding='utf-8')}\n{_exercises()}"


def _exercises() -> str:
    lines = ["# The exercises of the app", "", "Short name: name. How it goes. What to watch."]
    for part in library()["body_parts"]:
        lines += ["", f'## Part "{part["id"]}": {part["name"]}']
        lines += [
            f"- Ready set {each['name']!r}: {', '.join(each['workouts'])}. {each['note']}"
            for each in library()["sets"]
            if each["body_part"] == part["id"]
        ]
        lines += [
            f"{each['slug']}: {each['name']}. {each['description']} {each['careful']}"
            for each in library()["workouts"]
            if each["body_part"] == part["id"]
        ]
    return "\n".join(lines)


def about(question: Question) -> str:
    """Of the person who asks. No name, and nothing of who they are."""
    return "\n".join(
        [
            "# What the app knows about this person",
            "",
            f"The screens are in {LANGUAGES.get(question.language, 'English')}.",
            *_plan(question.plan),
            *_counted(question.counted),
        ]
    )


def _plan(plan: list[PlanLine]) -> list[str]:
    if not plan:
        return ["The plan is empty: nothing has been chosen yet."]
    return [f"The plan, {len(plan)} in this order:"] + [
        f"{place}. {line.name}: {line.reps} times{' on each side' if line.both_sides else ''}, "
        f"{line.hold_seconds} s each, {line.rest_seconds} s rest."
        + (f" In the last 14 days {_share(line.done, line.wanted)}." if line.wanted else "")
        for place, line in enumerate(plan, 1)
    ]


def _share(done: int, wanted: int) -> str:
    return f"{done} of {wanted} done ({round(100 * done / wanted)}%)"


def _counted(counted: Counted | None) -> list[str]:
    if counted is None:
        return ["No session yet, so nothing has been counted."]
    since = counted.days_since_last
    last = {0: "today", 1: "yesterday"}.get(since, f"{since} days ago")
    return [
        f"Sessions today: {counted.sessions_today}. The goal is {counted.daily_goal} a day.",
        f"The last session was {last}.",
        f"Days in a row: {counted.days_in_a_row}.",
        f"Last 7 days: {_days(counted.week_days, counted.week_average)}.",
        f"The 7 days before: {_days(counted.week_before_days, counted.week_before_average)}.",
        f"Last 14 days: {counted.week_days + counted.week_before_days} days with a session.",
        f"Last 30 days: {_days(counted.month_days, counted.month_average)}.",
        f"Since the beginning: {counted.all_days} days with a session.",
    ]


def _days(days: int, average: int) -> str:
    return f"{days} days with a session, {average}% done on average" if days else "no session"
