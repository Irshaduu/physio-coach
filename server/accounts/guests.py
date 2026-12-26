"""Guests: everybody at first. The phone makes the id and the secret, the server the user."""

import uuid

from django.conf import settings
from django.contrib.auth import login
from django.contrib.auth.hashers import make_password
from django.db import IntegrityError, transaction
from django.http import HttpRequest
from django.utils import timezone

from accounts.cleaning import clean_up
from accounts.limits import address, count
from accounts.models import User
from accounts.people import lock, stay, username_for
from config.problems import Refused


def enter_as_guest(
    request: HttpRequest, guest_id: uuid.UUID, secret: str, language: str
) -> tuple[User, bool]:
    """The guest, and whether the server has nothing of them. Safe to repeat."""
    user = User.objects.filter(guest_id=guest_id).first()
    if user and user.pk == request.user.pk:  # also when it is a real account by now
        return user, False
    if isinstance(request.user, User) and not request.user.is_guest and not request.user.is_demo:
        # Asking must never sign a real account out.
        raise Refused(409, "saved", "Somebody with an account is signed in.")
    if user is None and isinstance(request.user, User) and request.user.is_guest:
        return _rename(request, request.user, guest_id, secret), False
    if user is None:
        user = _make(request, guest_id, secret, language)
    if not user.is_guest or not user.check_password(secret):
        raise Refused(409, "saved", "This guest has an account now. Sign in to it.")
    User.objects.filter(pk=user.pk).update(last_seen_at=timezone.now())  # or it may be cleaned up
    login(request, user)
    # "Nothing" and not "just made": the first answer may have been lost on its way.
    return user, not (
        user.workouts.exists() or user.list_items.exists() or user.workout_sessions.exists()
    )


def count_new_guest(request: HttpRequest) -> None:
    count("new guest", address(request), settings.NEW_GUESTS_PER_HOUR)


def _make(request: HttpRequest, guest_id: uuid.UUID, secret: str, language: str) -> User:
    count_new_guest(request)
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username_for(guest_id),
                secret,
                guest_id=guest_id,
                is_guest=True,
                language=language,
            )
    except IntegrityError:  # the same call arrived twice at once, and the other one was first
        return User.objects.get(guest_id=guest_id)
    clean_up()
    return user


def _rename(request: HttpRequest, guest: User, guest_id: uuid.UUID, secret: str) -> User:
    """The phone lost its tables but not its cookie. The guest goes on under the new id."""
    password = make_password(secret)
    with transaction.atomic():
        user = lock(guest)
        if user.is_guest and user.guest_id != guest_id:
            user.guest_id = guest_id
            user.username = username_for(guest_id)
            user.password = password
            user.save(update_fields=["guest_id", "username", "password", "updated_at"])
            stay(request, user)
    return user
