"""What somebody who means harm would try, and what a real host answers."""

import io
import json
import os
import subprocess
import sys
import uuid
from pathlib import Path

import pytest
from django.contrib.admin.models import LogEntry
from PIL import Image

from accounts.models import User
from config.settings import SERVER, TOP
from conftest import Phone, phone_of
from workouts.models import Workout


def many_passes(passes: int) -> bytes:
    """A small JPEG that is painted over and over again: few bytes, a lot of work."""
    file = io.BytesIO()
    Image.new("L", (64, 64), 128).save(file, "JPEG", progressive=True)
    picture = file.getvalue().removesuffix(b"\xff\xd9")
    last_pass = picture[picture.rindex(b"\xff\xc4") :]  # with its table
    return picture + last_pass * passes + b"\xff\xd9"


@pytest.mark.django_db
def test_a_photo_that_would_keep_the_server_busy_is_refused(user: User):
    """At 20 megapixels, 280 KB of this take 47 seconds, and 4 MB take many minutes."""
    workout = Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")
    file = io.BytesIO(many_passes(2000))
    answer = phone_of(user).post(f"/api/workouts/{workout.pk}/photo", {"file": file})
    assert answer.status_code in {413, 422}


@pytest.mark.django_db
def test_one_person_cannot_fill_the_database_with_sessions(signed_in: Phone):
    """400 of the largest sessions are 50 MB, and the free database has room for 1 GB."""
    item = {
        "workout_id": None,
        "name": "Wrist curl",
        "target_reps": 1,
        "hold_seconds": 1,
        "done_reps": 1,
    }
    session = {
        "started_at": "2026-01-01T10:00:00Z",
        "utc_offset_minutes": 0,
        "ended_at": "2026-01-01T10:30:00Z",
        "status": "finished",
        "daily_goal": 1,
        "items": [item],
    }
    codes = {
        signed_in.ask("PUT", f"/sessions/{uuid.uuid4()}", session).status_code for _ in range(600)
    }
    assert 429 in codes


@pytest.mark.django_db
def test_nobody_can_ask_for_one_username_after_the_other(user: User, guest: User):
    """Save says whether a name is taken. It has to, but not a thousand times."""
    phone = phone_of(guest)
    data = {"username": user.username, "password": "x"}
    codes = {phone.ask("POST", "/auth/save", data).status_code for _ in range(100)}
    assert 429 in codes


@pytest.mark.django_db
def test_the_admins_diary_forgets_a_deleted_person(user: User):
    boss = phone_of(User.objects.create_superuser("boss", "a long password"))
    new = {"password1": "seven green parrots", "password2": "seven green parrots"}
    assert boss.post(f"/admin/accounts/user/{user.pk}/password/", new).status_code == 302
    user.refresh_from_db()
    assert phone_of(user).ask("DELETE", "/me").status_code == 204
    assert not LogEntry.objects.filter(object_repr__contains=user.username).exists()


@pytest.mark.django_db
def test_the_admin_is_not_signed_in_for_a_year():
    """Whoever holds the owner's phone or computer could give anybody a new password."""
    User.objects.create_superuser("boss", "a long password")
    data = {"username": "boss", "password": "a long password"}
    answer = Phone().post("/admin/login/?next=/admin/", data)
    assert answer.status_code == 302
    assert int(answer.cookies["sessionid"]["max-age"] or 0) <= 24 * 60 * 60


@pytest.mark.django_db
def test_a_new_password_signs_out_every_other_phone(user: User):
    old_phone = phone_of(user)
    assert old_phone.ask("GET", "/bootstrap").status_code == 200
    user.set_password("seven green parrots")
    user.save()
    assert old_phone.ask("GET", "/bootstrap").status_code == 401


ON_A_HOST = """
import json, django
django.setup()
from django.core.management import call_command
from django.test import Client
call_command("migrate", verbosity=0)
phone = Client(headers={"host": "physio.example", "x-forwarded-proto": "https"})
data = {"id": "7d1c2f1e-6f0b-4b43-9d0e-3f1f5b8f3c11", "secret": "s" * 43, "language": "en"}
guest = phone.post("/api/auth/guest", data, "application/json")
answers = {
    "guest": guest,
    "plain http": phone.get("/api/health", headers={"x-forwarded-proto": "http"}),
    "other host": phone.get("/api/health", headers={"host": "evil.example"}),
    "nothing there": phone.get("/api/nothing"),
}
print(json.dumps({
    name: {
        "status": answer.status_code,
        "headers": dict(answer.headers),
        "cookies": {
            key: [bool(c["secure"]), bool(c["httponly"]), c["samesite"]]
            for key, c in answer.cookies.items()
        },
        "body": answer.content.decode(),
    }
    for name, answer in answers.items()
}))
"""


def test_what_a_real_host_answers(tmp_path: Path):
    """The real settings, in a fresh Python that nobody told to be in local development."""
    done = subprocess.run(  # noqa: S603
        [sys.executable, "-c", ON_A_HOST],
        cwd=SERVER,
        env={
            "PATH": os.environ["PATH"],
            "DJANGO_SETTINGS_MODULE": "config.settings",
            "SECRET_KEY": "made-up-for-this-test",
            "DATABASE_URL": f"sqlite:///{tmp_path / 'host.sqlite3'}",
            "ALLOWED_HOSTS": "physio.example",
        },
        capture_output=True,
        text=True,
        check=True,
    )
    answers = json.loads(done.stdout)
    guest = answers["guest"]
    assert guest["status"] == 200
    assert guest["cookies"]["sessionid"] == [True, True, "Lax"]
    assert guest["cookies"]["csrftoken"] == [True, False, "Lax"]  # the app reads this one
    assert guest["headers"]["Strict-Transport-Security"] == "max-age=31536000"
    assert guest["headers"]["X-Content-Type-Options"] == "nosniff"
    assert guest["headers"]["Cache-Control"] == "private, no-store"
    assert "frame-ancestors 'none'" in guest["headers"]["Content-Security-Policy"]
    assert answers["plain http"]["status"] == 301
    assert answers["other host"]["status"] == 400
    assert answers["nothing there"]["status"] == 404
    for name in ("other host", "nothing there"):
        body = answers[name]["body"]
        assert not any(word in body for word in ("Traceback", "DEBUG", "urlpatterns", "evil"))


def test_the_page_allows_no_script_of_strangers():
    hosting = json.loads((TOP / "vercel.json").read_text(encoding="utf-8"))
    headers = {each["key"]: each["value"] for each in hosting["headers"][0]["headers"]}
    parts = headers["Content-Security-Policy"].split("; ")
    policy = {name: allowed for name, *allowed in map(str.split, parts)}
    assert policy["default-src"] == ["'self'"]
    assert policy["script-src"] == ["'self'", "https://accounts.google.com/gsi/client"]
    assert policy["object-src"] == policy["frame-ancestors"] == ["'none'"]
