"""Signing in with Google: the browser goes there and comes back, the same way on every device.

1. /api/auth/google/start sends it to Google, with the secrets of this one trip.
2. Google sends it back to /api/auth/google/return with a code. The server asks Google whose code
   that is, and keeps the answer in a cookie that nobody else can write.
3. The app opens again at /google and asks for it with POST /api/auth/google. Before that it sends
   what still waits on the phone, as before every sign-in.

No script of Google's runs in the app, and Google hears nothing before somebody taps the button.
"""

import json
import logging
import re
import secrets
import time
from base64 import urlsafe_b64decode, urlsafe_b64encode
from hashlib import sha256
from http.client import HTTPException
from typing import Any, Literal, NamedTuple
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from django.core import signing
from django.http import HttpRequest, HttpResponse, HttpResponseRedirect
from django.utils.crypto import constant_time_compare

from accounts.limits import QUARTER, WRONG_PER_ADDRESS, address, count, uncount
from config.problems import Refused

log = logging.getLogger(__name__)

ASK = "https://accounts.google.com/o/oauth2/v2/auth"
TOKENS = "https://oauth2.googleapis.com/token"
ISSUERS = {"https://accounts.google.com", "accounts.google.com"}

PLACE = "/api/auth/google"  # the only addresses that get the cookies
TRIP = "google-trip"
PROOF = "google-proof"
TEN_MINUTES = 10 * 60


class Person(NamedTuple):
    sub: str  # Google's number for the account
    name: str  # the first name. Nothing else that Google knows is even looked at


def go(request: HttpRequest) -> HttpResponse:
    """Sends the browser to Google."""
    if not (settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET):
        return _back_to_the_app("google_refused")
    trip = {name: secrets.token_urlsafe(32) for name in ("state", "nonce", "verifier")}
    challenge = urlsafe_b64encode(sha256(trip["verifier"].encode()).digest())
    language = request.GET.get("language", "")
    query = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": _return_address(request),
        "response_type": "code",
        "scope": "openid profile",
        "state": trip["state"],
        "nonce": trip["nonce"],
        "code_challenge": challenge.decode().rstrip("="),
        "code_challenge_method": "S256",
        "prompt": "select_account",  # a family shares its phone
        "hl": language if re.fullmatch("[a-z]{2}", language) else "en",
    }
    answer = HttpResponseRedirect(f"{ASK}?{urlencode(query)}")
    _keep(answer, TRIP, trip, "Lax")  # it has to come along when Google sends the browser back
    return answer


def come_back(request: HttpRequest) -> HttpResponse:
    """Whatever happened at Google or here, the app goes on: only there is a way out for people."""
    if request.GET.get("error") == "access_denied":
        answer = _back_to_the_app("cancelled")
    else:
        try:
            person = _who(request)
            answer = _back_to_the_app()
            _keep(answer, PROOF, person._asdict(), "Strict")
        except Refused as refused:
            answer = _back_to_the_app(refused.problem.code)
        except Exception:
            log.exception("The way back from Google failed")
            answer = _back_to_the_app("server_error")
    answer.delete_cookie(TRIP, path=PLACE, samesite="Lax")
    return answer


def person_of(request: HttpRequest) -> Person:
    """Who Google has named a moment ago. Safe to ask again, after a lost answer."""
    said = read(request.COOKIES.get(PROOF, ""), PROOF)
    if not said:
        raise _refused()
    return Person(**said)


def forget(answer: HttpResponse) -> None:
    """Nobody comes in with it any more, for instance the next person at this computer."""
    answer.delete_cookie(PROOF, path=PLACE, samesite="Strict")


def _who(request: HttpRequest) -> Person:
    """Asks Google whose code this is."""
    trip = read(request.COOKIES.get(TRIP, ""), TRIP)
    if not trip or not constant_time_compare(request.GET.get("state", ""), trip["state"]):
        raise _refused()  # somebody else began this trip
    # Not before that. Any website can send its visitors here, and would use up their tries.
    place = address(request)
    count("wrong address", place, WRONG_PER_ADDRESS, QUARTER)
    form = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "client_secret": settings.GOOGLE_CLIENT_SECRET,
        "code": request.GET.get("code", ""),
        "code_verifier": trip["verifier"],
        "redirect_uri": _return_address(request),
        "grant_type": "authorization_code",
    }
    try:
        # Both are about addresses that are not https. This one is.
        question = Request(TOKENS, urlencode(form).encode())
        with urlopen(question, timeout=8) as answer:  # noqa: S310
            said = _content(json.load(answer)["id_token"])
        is_ours = said["iss"] in ISSUERS and said["aud"] == settings.GOOGLE_CLIENT_ID
        is_new = said["exp"] > time.time() - 30 and constant_time_compare(
            str(said["nonce"]), trip["nonce"]
        )
    except (OSError, HTTPException, ValueError, LookupError, TypeError) as error:
        raise _refused() from error
    if not (is_ours and is_new and said["sub"]):
        raise _refused()
    uncount("wrong address", place)
    name = said.get("given_name")
    return Person(str(said["sub"]), name if isinstance(name, str) else "")


def _content(token: str) -> dict[str, Any]:
    """What is written in Google's token. It came straight from Google over https, so its signature
    says nothing new (OpenID Connect Core, 3.1.3.7)."""
    body = token.split(".")[1]
    said: dict[str, Any] = json.loads(urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    return said


def _return_address(request: HttpRequest) -> str:
    """Google's console has to know it, letter by letter."""
    return request.build_absolute_uri(f"{PLACE}/return")


def _back_to_the_app(problem: str = "") -> HttpResponse:
    return HttpResponseRedirect(f"/google?problem={problem}" if problem else "/google")


def _keep(
    answer: HttpResponse, name: str, value: dict[str, str], samesite: Literal["Lax", "Strict"]
) -> None:
    answer.set_cookie(
        name,
        signing.dumps(value, salt=name),
        max_age=TEN_MINUTES,
        path=PLACE,
        secure=settings.SESSION_COOKIE_SECURE,
        httponly=True,
        samesite=samesite,
    )


def read(cookie: str, name: str) -> dict[str, str] | None:
    """What this server has written into it, not more than ten minutes ago."""
    try:
        value: dict[str, str] = signing.loads(cookie, salt=name, max_age=TEN_MINUTES)
    except signing.BadSignature:
        return None
    return value


def _refused() -> Refused:
    return Refused(400, "google_refused", "Google did not confirm this sign-in.")
