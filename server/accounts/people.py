"""Who is asking: the signed-in user, and what the phone is told about them."""

import uuid

from django.conf import settings
from django.contrib.auth import HASH_SESSION_KEY, login
from django.contrib.sessions.models import Session
from django.http import HttpRequest, HttpResponse

from accounts.models import User
from accounts.schemas import Me
from config.problems import Refused

# The start of a username nobody chose: a guest's, or that of an account with only Google.
NOT_CHOSEN = "guest-"


class SignedIn(HttpRequest):
    """A request to an address where somebody has to be signed in."""

    user: User


def username_for(guest_id: uuid.UUID) -> str:
    return f"{NOT_CHOSEN}{guest_id}"


def has_username(user: User) -> bool:
    return not user.is_demo and not user.username.startswith(NOT_CHOSEN)


def me(user: User) -> Me:
    return Me.model_validate(
        {
            "id": user.pk,
            "username": user.username if has_username(user) else None,
            "name": user.first_name,
            "is_guest": user.is_guest,
            "is_demo": user.is_demo,
            "has_google": user.google_sub is not None,
            "language": user.language,
            "daily_goal": user.daily_goal,
        }
    )


def lock(user: User) -> User:
    """Makes other changes for this person wait until the transaction ends, and reads them again.

    Everything that writes somebody's data does this first, so two requests never mix.
    """
    fresh = User.objects.select_for_update().filter(pk=user.pk).first()
    if fresh is None:  # deleted a moment ago
        raise Refused(401, "signed_out", "Sign in first.")
    return fresh


def enter(request: HttpRequest, user: User) -> None:
    """Signs `user` in, if it is somebody else than who is signed in already."""
    if request.user.pk != user.pk:
        login(request, user)


def stay(request: HttpRequest, user: User) -> None:
    """Keeps this phone signed in after a new password. Call it in the same transaction.

    The cookie stays the same on purpose. If the answer gets lost, the phone can simply ask again.
    """
    request.session[HASH_SESSION_KEY] = user.get_session_auth_hash()
    request.session.save()
    request.session.modified = False


def renew(request: HttpRequest, response: HttpResponse) -> None:
    """Signed in for another year from now.

    Writes only the date. With `session.modified` Django would write back all that it has read when
    this request came, and so undo a `stay` of the same moment: the phone would be signed out.
    """
    session = request.session
    Session.objects.filter(pk=session.session_key).update(expire_date=session.get_expiry_date())
    response.set_cookie(
        settings.SESSION_COOKIE_NAME,
        session.session_key or "",
        max_age=session.get_expiry_age(),
        secure=settings.SESSION_COOKIE_SECURE,
        httponly=settings.SESSION_COOKIE_HTTPONLY,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )
