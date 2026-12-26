import json
import time
import uuid
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from accounts import google
from accounts.models import Counter, User
from conftest import Phone, at_once, phone_of, problem
from workouts.models import Workout

pytestmark = pytest.mark.django_db

CLIENT_ID = "made-up.apps.example"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
STRANGER = rsa.generate_private_key(public_exponent=65537, key_size=2048)
Fetches = list[float]


@pytest.fixture(autouse=True)
def fetches(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Fetches:
    """Google's side: the test's own key at the address where Google's would be."""
    settings.GOOGLE_CLIENT_ID = CLIENT_ID
    public = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(KEY.public_key()))
    made: Fetches = []

    def fetch(self: jwt.PyJWKClient) -> dict[str, Any]:
        made.append(self.timeout)
        return {"keys": [{**public, "kid": "1", "use": "sig", "alg": "RS256"}]}

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fetch)
    monkeypatch.setattr(google, "keys", jwt.PyJWKClient("https://google.example", timeout=5))
    return made


def signed(key: Any = KEY, kid: str = "1", algorithm: str = "RS256", **changes: Any) -> str:
    now = int(time.time())
    says = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "sub": "1234567890",
        "iat": now,
        "exp": now + 3600,
        "email": "someone@mail.example",
        **changes,
    }
    says = {name: value for name, value in says.items() if value is not None}
    return jwt.encode(says, key, algorithm=algorithm, headers={"kid": kid})


def google_with(phone: Phone, credential: str | None = None) -> Any:
    return phone.ask("POST", "/auth/google", {"credential": credential or signed()})


def test_a_guest_becomes_an_account(guest: User):
    phone = phone_of(guest)
    for _ in range(2):  # the second time after a lost answer
        me = google_with(phone).json()
        assert (me["is_guest"], me["has_google"], me["username"]) == (False, True, None)
    user = User.objects.get()
    assert (user.pk, user.google_sub) == (guest.pk, "1234567890")
    assert user.guest_id == guest.guest_id


def test_nothing_else_of_googles_is_kept(guest: User):
    google_with(phone_of(guest))
    assert "mail.example" not in str(User.objects.values().get())


def test_an_account_adds_google(user: User):
    me = google_with(phone_of(user)).json()
    assert (me["username"], me["has_google"]) == ("asha", True)


def test_a_known_google_account_signs_in_and_the_guests_things_move(user: User, guest: User):
    User.objects.filter(pk=user.pk).update(google_sub="1234567890")
    Workout.objects.create(id=uuid.uuid4(), owner=guest, name="Wrist curl")
    assert google_with(phone_of(guest)).json()["username"] == "asha"
    assert user.workouts.count() == 1
    assert User.objects.count() == 1


def test_a_guests_things_do_not_move_into_a_closed_account(user: User, guest: User):
    User.objects.filter(pk=user.pk).update(google_sub="1234567890", is_active=False)
    phone = phone_of(guest)
    assert problem(google_with(phone)) == (400, "google_refused")
    assert phone.ask("GET", "/bootstrap").json()["me"]["is_guest"]


def test_an_unknown_one_with_nobody_signed_in_makes_an_account():
    phone = Phone()
    me = google_with(phone).json()
    assert (me["is_guest"], me["username"], me["has_google"]) == (False, None, True)
    assert phone.ask("PATCH", "/me", {}).status_code == 200
    assert google_with(Phone()).status_code == 200
    assert User.objects.count() == 1


def test_a_demo_stays_a_demo():
    phone = Phone()
    phone.ask("POST", "/demo")
    assert google_with(phone).json()["is_demo"] is False
    assert User.objects.filter(is_demo=True, google_sub=None).count() == 1


@pytest.mark.django_db(transaction=True)
def test_twice_at_once():
    credential = signed()
    answers = at_once(*[lambda: google_with(Phone(), credential)] * 2)
    assert [answer.status_code for answer in answers] == [200, 200]
    assert User.objects.count() == 1


def test_an_account_with_another_google_account(user: User):
    User.objects.filter(pk=user.pk).update(google_sub="other")
    assert problem(google_with(phone_of(user))) == (409, "other_google")


def test_an_account_never_turns_into_another_one(user: User):
    User.objects.create_user("ravi", "seven green parrots", google_sub="1234567890")
    phone = phone_of(user)
    assert problem(google_with(phone)) == (409, "other_google")
    assert phone.ask("GET", "/bootstrap").json()["me"]["username"] == "asha"


def test_an_account_with_only_google_can_get_a_username(guest: User):
    phone = phone_of(guest)
    google_with(phone)
    data = {"username": "chitra", "password": "seven green parrots"}
    assert phone.ask("POST", "/auth/save", data).json()["username"] == "chitra"


@pytest.mark.parametrize(
    "wrong",
    [
        {"aud": "another-app"},
        {"iss": "https://google.example"},
        {"exp": 1_700_000_000},
        {"sub": None},
        {"exp": None},
        {"kid": "2"},
        {"key": STRANGER},
        {"key": "a shared secret of enough length", "algorithm": "HS256"},
        {"key": None, "algorithm": "none"},
    ],
)
def test_what_google_did_not_sign_for_us_is_refused(wrong: dict[str, Any]):
    assert problem(google_with(Phone(), signed(**wrong))) == (400, "google_refused")
    assert not User.objects.exists()


@pytest.mark.parametrize("credential", ["x", "a.b.c", "ü.\x00.é"])
def test_nonsense(credential: str):
    assert problem(google_with(Phone(), credential)) == (400, "google_refused")


@pytest.mark.parametrize("data", [{}, {"credential": ""}, {"credential": "x" * 4097}])
def test_bad_input(data: dict[str, str]):
    assert problem(Phone().ask("POST", "/auth/google", data)) == (422, "invalid")


def test_without_a_client_id_it_is_off(settings: Any):
    settings.GOOGLE_CLIENT_ID = ""
    assert problem(google_with(Phone())) == (400, "google_refused")


def test_google_does_not_answer(monkeypatch: pytest.MonkeyPatch):
    def fail(self: jwt.PyJWKClient) -> Any:
        raise TimeoutError

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fail)
    assert problem(google_with(Phone())) == (400, "google_refused")


def test_the_keys_are_asked_for_once_and_with_a_time_limit(fetches: Fetches):
    google_with(Phone())
    google_with(Phone())
    assert fetches == [5]


def test_refused_ones_are_limited():
    codes = [google_with(Phone(), "x").status_code for _ in range(31)]
    assert codes == [400] * 30 + [429]
    Counter.objects.update(ends_at=0)
    assert google_with(Phone()).status_code == 200
