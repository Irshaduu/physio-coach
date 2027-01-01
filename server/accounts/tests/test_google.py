import hashlib
import io
import json
import time
import uuid
from base64 import urlsafe_b64encode
from http.client import IncompleteRead
from typing import Any
from urllib.parse import parse_qsl, urlsplit

import pytest
from django.core import signing
from django.db import OperationalError

from accounts import google
from accounts.models import Counter, User
from conftest import Phone, at_once, phone_of, problem
from workouts.models import Workout

pytestmark = pytest.mark.django_db

CLIENT_ID, SECRET = "made-up.apps.example", "a made-up secret"
RETURN = "/api/auth/google/return"


def coded(what: bytes) -> str:
    return urlsafe_b64encode(what).decode().rstrip("=")


class Google:
    """Google's side: it knows who somebody is, and says so to whoever brings the right code."""

    def __init__(self) -> None:
        now = int(time.time())
        self.says: dict[str, Any] = {
            "iss": "https://accounts.google.com",
            "aud": CLIENT_ID,
            "sub": "1234567890",
            "iat": now,
            "exp": now + 3600,
            "name": "Asha Menon",
            "given_name": "Asha",
            "picture": "https://pictures.example/asha",
        }
        self.asked: list[dict[str, str]] = []
        self.answer: bytes | Exception | None = None

    def __call__(self, request: Any, timeout: float) -> io.BytesIO:
        assert request.full_url == "https://oauth2.googleapis.com/token"
        assert timeout <= 10
        self.asked.append(dict(parse_qsl(request.data.decode())))
        if isinstance(self.answer, Exception):
            raise self.answer
        token = ".".join(["head", coded(json.dumps(self.says).encode()), "signature"])
        whole = json.dumps({"id_token": token}).encode()
        return io.BytesIO(whole if self.answer is None else self.answer)


@pytest.fixture(autouse=True)
def there(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Google:
    settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET = CLIENT_ID, SECRET
    side = Google()
    monkeypatch.setattr(google, "urlopen", side)
    return side


def go(phone: Phone, query: str = "") -> dict[str, str]:
    """Taps the button: what the browser takes along to Google."""
    answer = phone.get(f"/api/auth/google/start{query}")
    address = urlsplit(answer.headers["Location"])
    assert (answer.status_code, address.netloc) == (302, "accounts.google.com")
    return dict(parse_qsl(address.query))


def come_back(phone: Phone, there: Google, **changes: str) -> str:
    """Chooses an account at Google: where the app opens again."""
    asked = go(phone)
    there.says.setdefault("nonce", asked["nonce"])
    answer = phone.get(RETURN, {"code": "4/abc", "state": asked["state"], **changes})
    there.says.pop("nonce", None)
    assert answer.status_code == 302
    return str(answer.headers["Location"])


def google_with(phone: Phone, there: Google) -> Any:
    """The whole way: to Google, back, and in."""
    assert come_back(phone, there) == "/google"
    return enter(phone)


def enter(phone: Phone, language: str = "ml") -> Any:
    return phone.ask("POST", "/auth/google", {"language": language})


def test_the_way_there():
    phone = Phone()
    asked = go(phone, "?language=ml")
    assert asked["redirect_uri"] == f"http://testserver{RETURN}"
    assert (asked["client_id"], asked["response_type"], asked["hl"]) == (CLIENT_ID, "code", "ml")
    assert asked["scope"] == "openid profile"  # no email
    assert asked["prompt"] == "select_account"  # a family shares its phone
    assert [go(phone, words)["hl"] for words in ("?language=id", "", "?language=<b>")] == [
        "id",
        "en",
        "en",
    ]
    assert SECRET not in str(asked)


def test_the_way_back(there: Google):
    phone = Phone()
    challenge = go(phone)["code_challenge"]
    assert come_back(phone, there) == "/google"
    [form] = there.asked
    assert (form["client_secret"], form["code"]) == (SECRET, "4/abc")
    assert form["redirect_uri"] == f"http://testserver{RETURN}"
    # Only whoever began this trip can use its code.
    assert coded(hashlib.sha256(form["code_verifier"].encode()).digest()) != challenge
    trip = google.read(phone.cookies["google-proof"].value, "google-proof")
    assert trip == {"sub": "1234567890", "name": "Asha"}


def test_the_code_belongs_to_the_trip(there: Google):
    phone = Phone()
    asked = go(phone)
    there.says["nonce"] = asked["nonce"]
    phone.get(RETURN, {"code": "4/abc", "state": asked["state"]})
    verifier = there.asked[0]["code_verifier"]
    assert coded(hashlib.sha256(verifier.encode()).digest()) == asked["code_challenge"]


def test_the_cookies_are_for_the_server_only(there: Google):
    phone = Phone()
    go(phone)
    trip = phone.cookies["google-trip"]
    assert (trip["httponly"], trip["samesite"], trip["path"]) == (True, "Lax", "/api/auth/google")
    come_back(phone, there)
    proof = phone.cookies["google-proof"]
    assert (proof["httponly"], proof["samesite"]) == (True, "Strict")
    assert proof["max-age"] == 600
    assert phone.cookies["google-trip"].value == ""


def test_a_guest_becomes_an_account(guest: User, there: Google):
    phone = phone_of(guest)
    me = google_with(phone, there).json()
    assert enter(phone).json() == me  # again, after a lost answer
    assert (me["is_guest"], me["has_google"], me["username"]) == (False, True, None)
    user = User.objects.get()
    assert (user.pk, user.google_sub) == (guest.pk, "1234567890")
    assert user.guest_id == guest.guest_id


def test_nothing_else_of_googles_is_kept(guest: User, there: Google):
    google_with(phone_of(guest), there)
    kept = str(User.objects.values().get())
    assert "Menon" not in kept
    assert "pictures.example" not in kept


def test_the_first_name_is_taken_only_if_nobody_typed_one(guest: User, there: Google):
    assert google_with(phone_of(guest), there).json()["name"] == "Asha"
    typed = User.objects.create_user("guest-2", first_name="Ammu", is_guest=True)
    there.says["sub"] = "2"
    assert google_with(phone_of(typed), there).json()["name"] == "Ammu"


@pytest.mark.parametrize(
    ("given", "name"), [(None, ""), (7, ""), (" മിനി\x00 ", "മിനി"), ("x" * 70, "x" * 60)]
)
def test_a_strange_first_name(given: Any, name: str, there: Google):
    there.says["given_name"] = given
    assert google_with(Phone(), there).json()["name"] == name


def test_an_account_adds_google(user: User, there: Google):
    me = google_with(phone_of(user), there).json()
    assert (me["username"], me["has_google"]) == ("asha", True)


def test_a_known_google_account_signs_in_and_the_guests_things_move(
    user: User, guest: User, there: Google
):
    User.objects.filter(pk=user.pk).update(google_sub="1234567890")
    Workout.objects.create(id=uuid.uuid4(), owner=guest, name="Wrist curl")
    me = google_with(phone_of(guest), there).json()
    assert (me["username"], me["language"]) == ("asha", "en")  # its own, not that of this phone
    assert user.workouts.count() == 1
    assert User.objects.count() == 1


def test_a_guests_things_do_not_move_into_a_closed_account(user: User, guest: User, there: Google):
    User.objects.filter(pk=user.pk).update(google_sub="1234567890", is_active=False)
    phone = phone_of(guest)
    assert problem(google_with(phone, there)) == (400, "google_refused")
    assert phone.ask("GET", "/bootstrap").json()["me"]["is_guest"]


def test_an_unknown_one_with_nobody_signed_in_makes_an_account(there: Google):
    phone = Phone()
    me = google_with(phone, there).json()
    assert (me["is_guest"], me["username"], me["has_google"]) == (False, None, True)
    assert me["language"] == "ml"  # that of the phone
    assert phone.ask("PATCH", "/me", {}).status_code == 200
    assert google_with(Phone(), there).status_code == 200
    assert User.objects.count() == 1


def test_a_demo_stays_a_demo(there: Google):
    phone = Phone()
    phone.ask("POST", "/demo")
    assert google_with(phone, there).json()["is_demo"] is False
    assert User.objects.filter(is_demo=True, google_sub=None).count() == 1


@pytest.mark.django_db(transaction=True)
def test_twice_at_once(there: Google):
    phones = [Phone(), Phone()]
    assert [come_back(phone, there) for phone in phones] == ["/google"] * 2
    answers = at_once(*[lambda phone=phone: enter(phone) for phone in phones])
    assert [answer.status_code for answer in answers] == [200, 200]
    assert User.objects.count() == 1


def test_an_account_with_another_google_account(user: User, there: Google):
    User.objects.filter(pk=user.pk).update(google_sub="other")
    assert problem(google_with(phone_of(user), there)) == (409, "other_google")


def test_an_account_never_turns_into_another_one(user: User, there: Google):
    User.objects.create_user("ravi", "seven green parrots", google_sub="1234567890")
    phone = phone_of(user)
    assert problem(google_with(phone, there)) == (409, "other_google")
    assert phone.ask("GET", "/bootstrap").json()["me"]["username"] == "asha"


def test_an_account_with_only_google_can_get_a_username(guest: User, there: Google):
    phone = phone_of(guest)
    google_with(phone, there)
    data = {"username": "chitra", "password": "seven green parrots"}
    assert phone.ask("POST", "/auth/save", data).json()["username"] == "chitra"


REFUSED = "/google?problem=google_refused"


@pytest.mark.parametrize(
    "wrong",
    [
        {"aud": "another-app"},
        {"iss": "https://google.example"},
        {"exp": 1_700_000_000},
        {"exp": "soon"},
        {"sub": None},
        {"nonce": "of another trip"},
        {"nonce": None},
    ],
)
def test_what_google_did_not_say_for_this_trip_is_refused(wrong: dict[str, Any], there: Google):
    there.says |= wrong
    phone = Phone()
    assert come_back(phone, there) == REFUSED
    assert problem(enter(phone)) == (400, "google_refused")
    assert not User.objects.exists()


@pytest.mark.parametrize(
    "answer", [b"", b"<html>", b"[]", b"{}", b'{"id_token": "x"}', b'{"id_token": "a.b.c"}']
)
def test_nonsense_from_google(answer: bytes, there: Google):
    there.answer = answer
    assert come_back(Phone(), there) == REFUSED


@pytest.mark.parametrize("error", [TimeoutError(), IncompleteRead(b"{")])
def test_google_does_not_answer(error: Exception, there: Google):
    there.answer = error
    assert come_back(Phone(), there) == REFUSED


def test_there_is_a_way_back_also_when_our_own_server_breaks(
    there: Google, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
):
    def no_database(*_: object) -> None:
        raise OperationalError("no answer")

    monkeypatch.setattr(google, "count", no_database)
    assert come_back(Phone(), there) == "/google?problem=server_error"
    assert "no answer" in caplog.text


@pytest.mark.parametrize("changes", [{"state": "x"}, {"state": ""}, {"state": "ü"}])
def test_the_trip_of_somebody_else_is_refused(changes: dict[str, str], there: Google):
    assert come_back(Phone(), there, **changes) == REFUSED
    assert there.asked == []


def test_nobody_comes_back_without_having_gone(there: Google):
    answer = Phone().get(RETURN, {"code": "4/abc", "state": "x"})
    assert answer.headers["Location"] == REFUSED
    assert there.asked == []


def test_somebody_who_changes_their_mind_at_google(there: Google):
    asked = go(phone := Phone())
    answer = phone.get(RETURN, {"error": "access_denied", "state": asked["state"]})
    assert answer.headers["Location"] == "/google?problem=cancelled"
    assert problem(enter(phone)) == (400, "google_refused")


# With names of their own: the time is in a signed value, and it would be in the name of the test.
@pytest.mark.parametrize(
    "proof",
    ["", "x", signing.dumps({"sub": "1"}), signing.dumps("x")],
    ids=["empty", "made up", "signed for something else", "signed text"],
)
def test_nobody_can_make_up_what_google_said(proof: str):
    phone = Phone()
    phone.cookies["google-proof"] = proof
    assert problem(enter(phone)) == (400, "google_refused")


def test_what_google_said_is_good_for_ten_minutes(there: Google, monkeypatch: pytest.MonkeyPatch):
    phone = Phone()
    come_back(phone, there)
    later = time.time() + 601
    monkeypatch.setattr("django.core.signing.time.time", lambda: later)
    assert problem(enter(phone)) == (400, "google_refused")


def test_bad_input():
    assert problem(Phone().ask("POST", "/auth/google", {})) == (422, "invalid")


@pytest.mark.parametrize("missing", ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"])
def test_without_both_keys_it_is_off(missing: str, settings: Any):
    setattr(settings, missing, "")
    answer = Phone().get("/api/auth/google/start")
    assert answer.headers["Location"] == REFUSED


def test_signing_out_forgets_what_google_said(there: Google):
    phone = Phone()
    google_with(phone, there)
    # The app asks something first, and then the same person comes in again.
    assert phone.ask("POST", "/auth/sign-out?again=true").status_code == 204
    assert enter(phone).status_code == 200
    for method, path in [("POST", "/auth/sign-out"), ("DELETE", "/me")]:
        google_with(phone, there)
        assert phone.ask(method, path).status_code == 204
        assert problem(enter(phone)) == (400, "google_refused")  # the next one at this computer


def test_another_website_cannot_use_up_somebodys_tries(user: User):
    for _ in range(40):
        assert Phone().get(RETURN).headers["Location"] == REFUSED  # as a picture on its page
    data = {"username": "asha", "password": "a long password"}
    assert Phone().ask("POST", "/auth/sign-in", data).status_code == 200


def test_refused_ones_are_limited(there: Google):
    there.answer = b"{}"
    places = [come_back(Phone(), there) for _ in range(31)]
    assert places == [REFUSED] * 30 + ["/google?problem=too_many"]
    assert len(there.asked) == 30
    Counter.objects.update(ends_at=0)
    there.answer = None
    assert google_with(Phone(), there).status_code == 200


def test_good_ones_are_not_counted(there: Google):
    for _ in range(35):
        assert come_back(Phone(), there) == "/google"
