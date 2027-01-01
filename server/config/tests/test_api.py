"""The contract itself: every address exists, is closed to strangers and names its problems."""

import json
import re
import uuid
from typing import Any

import pytest
from django.test import Client

from config.api import api
from config.settings import SERVER

DESCRIPTION: dict[str, Any] = json.loads(json.dumps(api.get_openapi_schema(path_prefix="/api/")))
OPEN = {"/api/health", "/api/csrf", "/api/auth/guest", "/api/auth/google", "/api/auth/sign-in"}
OPEN |= {"/api/jessie"}
OPEN |= {"/api/demo"}
ADDRESSES = [(method, path) for path, methods in DESCRIPTION["paths"].items() for method in methods]


def fill(path: str) -> str:
    return path.replace("{id}", str(uuid.uuid4())).replace("{part}", "name")


def test_description_is_up_to_date():
    stored = json.loads((SERVER / "openapi.json").read_text(encoding="utf-8"))
    assert stored == DESCRIPTION, "Run the command 'Update the contract' in AGENTS.md"


def test_all_addresses_are_there():
    assert len(ADDRESSES) == 19


def test_the_phone_cannot_empty_a_workout_by_forgetting_a_field():
    """Its types ask for every field that is required or has a default in the contract."""
    workout = DESCRIPTION["components"]["schemas"]["WorkoutIn"]
    asked_for = {
        *workout["required"],
        *(k for k, v in workout["properties"].items() if "default" in v),
    }
    assert asked_for == set(workout["properties"])


def test_names_are_unique():
    names = [DESCRIPTION["paths"][path][method]["operationId"] for method, path in ADDRESSES]
    assert len(set(names)) == len(names)


@pytest.mark.django_db
@pytest.mark.parametrize(("method", "path"), [a for a in ADDRESSES if a[1] not in OPEN])
def test_closed_to_strangers(method: str, path: str):
    answer = getattr(Client(), method)(fill(path), content_type="application/json")
    assert answer.status_code == 401
    assert answer.json()["code"] == "signed_out"


@pytest.mark.django_db
@pytest.mark.parametrize(("method", "path"), [a for a in ADDRESSES if a[0] != "get"])
def test_a_write_without_the_token_is_refused(method: str, path: str, user: Any):
    client = Client(enforce_csrf_checks=True)
    client.force_login(user)
    answer = getattr(client, method)(fill(path), content_type="application/json")
    assert answer.status_code == 403
    assert answer.json()["code"] == "csrf"


@pytest.mark.parametrize(("method", "path"), ADDRESSES)
def test_problems_are_described(method: str, path: str):
    if path in {"/api/health", "/api/csrf"}:
        return
    answers = DESCRIPTION["paths"][path][method]["responses"]
    assert {"401", "403", "413", "422", "429"} <= set(answers)


def test_health_does_not_wake_the_database(client: Client):
    # Without the django_db mark, any query fails this test.
    assert client.get("/api/health").json() == {"ok": True}


def test_csrf_gives_the_cookie(client: Client):
    answer = client.get("/api/csrf")
    assert answer.status_code == 204
    assert re.fullmatch(r"\w{32}", answer.cookies["csrftoken"].value)


def test_a_guest_call_with_the_token_gets_through(db: None):
    client = Client(enforce_csrf_checks=True)
    client.get("/api/csrf")
    answer = client.post(
        "/api/auth/guest",
        {"id": str(uuid.uuid4()), "secret": "s" * 32, "language": "ml"},
        content_type="application/json",
        headers={"X-CSRFToken": client.cookies["csrftoken"].value},
    )
    assert answer.status_code == 200


def test_a_bad_field_is_named(signed_in: Client):
    answer = signed_in.put(
        f"/api/workouts/{uuid.uuid4()}", {"name": ""}, content_type="application/json"
    )
    assert answer.status_code == 422
    assert answer.json()["code"] == "invalid"
    assert answer.json()["field"] == "name"


def test_a_bad_row_is_named(signed_in: Client):
    row = {"workout_id": str(uuid.uuid4()), "reps": 0, "hold_seconds": 10, "rest_seconds": 5}
    answer = signed_in.put("/api/list", [row], content_type="application/json")
    assert (answer.status_code, answer.json()["field"]) == (422, "rows.0.reps")


def takes_json(method: str, path: str) -> bool:
    body = DESCRIPTION["paths"][path][method].get("requestBody", {"content": {}})
    return "application/json" in body["content"]


@pytest.mark.parametrize(("method", "path"), [a for a in ADDRESSES if takes_json(*a)])
def test_too_much_json_is_refused(signed_in: Client, method: str, path: str):
    answer = getattr(signed_in, method)(
        fill(path), {"name": "x" * 300_000}, content_type="application/json"
    )
    assert answer.status_code == 413
    assert answer.json()["code"] == "too_large"


@pytest.mark.parametrize("body", ["{", "\ud800", b"\xff", "[" * 100_000, '{"name": "\\ud800"}'])
def test_what_is_no_json_is_refused(signed_in: Client, body: str | bytes):
    content = body.encode("utf-8", "surrogatepass") if isinstance(body, str) else body
    answer = signed_in.put(f"/api/workouts/{uuid.uuid4()}", content, "application/json")
    assert answer.status_code in {400, 422}
    assert answer.json()["code"] == "invalid"
