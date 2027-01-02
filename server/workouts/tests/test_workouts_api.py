import uuid
from collections.abc import Callable
from typing import Any

import pytest

from accounts.models import User
from conftest import Phone, at_once, phone_of, problem, quiet
from workouts.library import library
from workouts.mine import MAX_WORKOUTS
from workouts.models import ListItem, Workout

pytestmark = pytest.mark.django_db

READY = [workout["id"] for workout in library()["workouts"]]


def save(phone: Phone, workout_id: Any, name: str = "Wrist curl", **more: Any) -> Any:
    return phone.ask("PUT", f"/workouts/{workout_id}", {"name": name, **more})


def row(workout_id: Any, reps: int = 12, *, both_sides: bool = False) -> dict[str, Any]:
    numbers = {"reps": reps, "hold_seconds": 6, "rest_seconds": 0, "both_sides": both_sides}
    return {"workout_id": str(workout_id), **numbers}


def order(answer: Any) -> list[str]:
    assert answer.status_code == 200
    return [stored["workout_id"] for stored in answer.json()]


def test_a_new_workout(signed_in: Phone, new_id: uuid.UUID):
    for _ in range(3):  # the answer got lost twice
        answer = save(signed_in, new_id, " Wrist curl ", description="Slowly.\nTwice a day.")
    assert answer.json() == {
        "id": str(new_id),
        "mine": True,
        "name": "Wrist curl",
        "description": "Slowly.\nTwice a day.",
        "body_part": None,
        "photo_url": None,
        "suggested": None,
    }
    assert Workout.objects.filter(owner__isnull=False).count() == 1
    stored = ListItem.objects.get()
    assert (stored.reps, stored.hold_seconds, stored.rest_seconds) == (10, 5, 3)
    assert not stored.both_sides


def test_changing_a_workout(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id, description="Old")
    signed_in.ask("PUT", "/list", [row(new_id)])
    assert save(signed_in, new_id, "Neck turn").json()["name"] == "Neck turn"
    workout = Workout.objects.get(pk=new_id)
    assert (workout.name, workout.description) == ("Neck turn", "")
    assert ListItem.objects.get().reps == 12


def test_the_body_part_of_my_workout(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id)
    assert save(signed_in, new_id, body_part="knee").json()["body_part"] == "knee"
    assert signed_in.ask("GET", "/bootstrap").json()["workouts"][0]["body_part"] == "knee"
    assert save(signed_in, new_id, body_part=None).json()["body_part"] is None
    assert save(signed_in, uuid.uuid4(), body_part="knee").json()["body_part"] == "knee"


@pytest.mark.parametrize("part", ["eye", "", "\x00", "\ud83d", "x" * 10_000])
def test_a_body_part_the_server_does_not_know(signed_in: Phone, new_id: uuid.UUID, part: str):
    """A newer phone knows more of them. It must not lose the workout over that."""
    for _ in range(2):  # a new workout, and the same one changed
        answer = save(signed_in, new_id, "Eye roll", body_part=part)
        assert (answer.status_code, answer.json()["body_part"]) == (200, None)
    assert Workout.objects.get(pk=new_id).name == "Eye roll"


@pytest.mark.django_db(transaction=True)
def test_the_same_workout_sent_twice_at_once(user: User, new_id: uuid.UUID):
    phones = [phone_of(user), phone_of(user)]
    answers = at_once(lambda: save(phones[0], new_id), lambda: save(phones[1], new_id))
    assert [answer.status_code for answer in answers] == [200, 200]
    assert ListItem.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_two_people_with_the_same_id_at_once(user: User, other: User, new_id: uuid.UUID):
    phones = [phone_of(user), phone_of(other)]
    answers = at_once(lambda: save(phones[0], new_id), lambda: save(phones[1], new_id))
    assert sorted(answer.status_code for answer in answers) == [200, 404]


@pytest.mark.parametrize("name", ["", "   ", "\x00", "x" * 81, None, 7])
def test_a_bad_name(signed_in: Phone, new_id: uuid.UUID, name: Any):
    answer = save(signed_in, new_id, name)
    assert (problem(answer), answer.json()["field"]) == ((422, "invalid"), "name")


def test_a_description_that_is_too_long(signed_in: Phone, new_id: uuid.UUID):
    assert problem(save(signed_in, new_id, description="x" * 301)) == (422, "invalid")


def test_malayalam_and_characters_the_database_refuses(signed_in: Phone, new_id: uuid.UUID):
    name = "കൈ\u200cമുട്ട് \N{FLEXED BICEPS}"
    assert save(signed_in, new_id, f"{name}\x00 \ud83d").json()["name"] == name


def test_two_hundred_are_the_most(user: User, new_id: uuid.UUID):
    Workout.objects.bulk_create(
        Workout(id=uuid.uuid4(), owner=user, name="x") for _ in range(MAX_WORKOUTS)
    )
    phone = phone_of(user)
    assert problem(save(phone, new_id)) == (422, "invalid")
    assert save(phone, Workout.objects.filter(owner=user)[0].pk).status_code == 200


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_other_peoples_and_ready_made_ones(user: User, other: User, method: str):
    theirs = Workout.objects.create(id=uuid.uuid4(), owner=other, name="Neck turn")
    for workout_id in (theirs.pk, READY[0]):
        answer = phone_of(user).ask(method, f"/workouts/{workout_id}", {"name": "Mine now"})
        assert problem(answer) == (404, "not_found")
    assert Workout.objects.get(pk=theirs.pk).name == "Neck turn"
    assert Workout.objects.filter(owner=None).count() == len(READY)


def test_deleting_and_deleting_again(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id)
    for _ in range(2):
        assert signed_in.ask("DELETE", f"/workouts/{new_id}").status_code == 204
    assert not ListItem.objects.exists()


# --- The list ---


def test_the_list_is_stored_in_its_order(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id)
    rows = [row(READY[3], both_sides=True), row(new_id, 7), row(READY[0])]
    for _ in range(3):
        assert signed_in.ask("PUT", "/list", rows).json() == rows
    assert signed_in.ask("PUT", "/list", rows[::-1]).json() == rows[::-1]


def test_a_phone_that_does_not_know_both_sides_yet(signed_in: Phone):
    old = row(READY[0])
    del old["both_sides"]
    assert signed_in.ask("PUT", "/list", [old]).json() == [{**old, "both_sides": False}]


def test_an_old_list_cannot_hide_a_new_workout(signed_in: Phone):
    old, new, newest = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    for workout_id in (old, new):
        save(signed_in, workout_id)
    signed_in.ask("PUT", "/list", [row(new, 33, both_sides=True), row(old)])
    save(signed_in, newest)
    answer = signed_in.ask("PUT", "/list", [row(READY[0]), row(old)])  # a phone that was away
    assert order(answer) == [READY[0], str(old), str(new), str(newest)]
    assert [stored["reps"] for stored in answer.json()] == [12, 12, 33, 10]
    assert [stored["both_sides"] for stored in answer.json()] == [False, False, True, False]


def test_an_empty_list_keeps_my_own(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id)
    signed_in.ask("PUT", "/list", [row(READY[0]), row(new_id)])
    assert order(signed_in.ask("PUT", "/list", [])) == [str(new_id)]


def test_rows_that_cannot_be_are_skipped(signed_in: Phone, other: User):
    theirs = Workout.objects.create(id=uuid.uuid4(), owner=other, name="Neck turn")
    rows = [row(uuid.uuid4()), row(theirs.pk), row(READY[1], 3), row(READY[1], 4)]
    answer = signed_in.ask("PUT", "/list", rows)
    assert answer.json() == [row(READY[1], 3)]


def test_a_list_of_somebody_else_does_not_change(user: User, other: User):
    phone_of(other).ask("PUT", "/list", [row(READY[0])])
    phone_of(user).ask("PUT", "/list", [row(READY[1])])
    assert [str(item.workout_id) for item in other.list_items.all()] == [READY[0]]


# Two devices. What was done on this phone comes on top of what the other one has done meanwhile.


def change(phone: Phone, rows: list[dict[str, Any]], changed: Any = (), gone: Any = ()) -> Any:
    data = {"rows": rows, "changed": [*map(str, changed)], "gone": [*map(str, gone)]}
    return phone.ask("PATCH", "/list", data)


def test_what_another_device_has_added_stays(signed_in: Phone):
    added = [row(READY[3], 7), row(READY[2], 8, both_sides=True)]
    signed_in.ask("PUT", "/list", [row(READY[0]), row(READY[1]), *added])
    mine = [row(READY[1]), row(READY[0], 30)]  # another order, and another number
    for _ in range(2):  # the first answer got lost
        assert change(signed_in, mine, changed=READY[:1]).json() == [*mine, *added]


def test_what_was_taken_out_on_this_phone_is_gone(signed_in: Phone, new_id: uuid.UUID):
    save(signed_in, new_id)
    signed_in.ask("PUT", "/list", [row(READY[0]), row(READY[1]), row(new_id, 7)])
    answer = change(signed_in, [row(READY[1])], gone=[READY[0], new_id])
    assert answer.json() == [row(READY[1]), row(new_id, 7)]  # my own one has to be deleted


def test_numbers_that_nobody_touched_on_this_phone_stay_as_they_are_now(signed_in: Phone):
    signed_in.ask("PUT", "/list", [row(READY[0], 9), row(READY[1], 9), row(READY[2], 5)])
    old = [row(READY[0], 5), row(READY[1], 6), row(READY[2], 6)]
    answer = change(signed_in, old, changed=READY[1:3])
    assert answer.json() == [row(READY[0], 9), row(READY[1], 6), row(READY[2], 6)]


def test_what_was_taken_out_elsewhere_stays_on_a_phone_that_still_has_it(signed_in: Phone):
    signed_in.ask("PUT", "/list", [row(READY[1])])
    mine = [row(READY[0]), row(READY[1], 30)]
    answer = change(signed_in, mine, changed=READY[1:2])
    assert answer.json() == mine  # rather too much than something lost


@pytest.mark.django_db(transaction=True)
def test_the_same_list_twice_at_once(user: User):
    phones = [phone_of(user), phone_of(user)]
    rows = [row(workout_id) for workout_id in READY]
    answers = at_once(*[lambda phone=phone: phone.ask("PUT", "/list", rows) for phone in phones])
    assert [answer.status_code for answer in answers] == [200, 200]
    assert ListItem.objects.count() == len(READY)


@pytest.mark.parametrize(
    "rows",
    [
        {},
        [{}],
        [{**row("x")}],
        [row(READY[0], 51)],
        [{**row(READY[0]), "hold_seconds": 0}],
        [{**row(READY[0]), "both_sides": "left"}],
    ],
)
def test_a_bad_list(signed_in: Phone, rows: Any):
    assert problem(signed_in.ask("PUT", "/list", rows)) == (422, "invalid")


def test_a_change_that_does_not_say_what_was_done(signed_in: Phone):
    answer = signed_in.ask("PATCH", "/list", {"rows": [row(READY[0])], "changed": []})
    assert (problem(answer), answer.json()["field"]) == ((422, "invalid"), "gone")


def test_a_list_that_is_too_large(signed_in: Phone):
    rows = [row(READY[0])] * 3000
    assert problem(signed_in.ask("PUT", "/list", rows)) == (413, "too_large")


def test_a_list_is_kept_when_a_workout_is_deleted_meanwhile(
    just_before: Callable[..., None], user: User, new_id: uuid.UUID
):
    tablet, phone = phone_of(user), quiet(phone_of(user))
    save(phone, new_id)
    just_before(
        ListItem.objects, "bulk_create", lambda: tablet.ask("DELETE", f"/workouts/{new_id}")
    )
    answer = phone.ask("PUT", "/list", [row(new_id)])
    assert answer.status_code == 200
