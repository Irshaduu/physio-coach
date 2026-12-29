"""Real accounts: a username and a password, or Google."""

import uuid

from django.contrib.auth import authenticate
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import HttpRequest

from accounts.google import Person
from accounts.limits import QUARTER, WRONG_PER_ADDRESS, address, count, uncount
from accounts.models import User
from accounts.moving import move_guest
from accounts.people import NOT_CHOSEN, enter, has_username, lock, stay, username_for
from accounts.schemas import NAME_LENGTH
from config.problems import Refused
from config.text import tidy

WRONG_PER_NAME = 10
SAVES = 20
SAVES_PER_ADDRESS = 60


def check_password(request: HttpRequest, username: str, password: str) -> User:
    """The account with this username and password. Wrong tries are counted for both sides."""
    # In capitals, because that is how the database compares names.
    name, place = username.upper(), address(request)
    # The address first: once it is over its limit, it cannot lock out anybody else.
    count("wrong address", place, WRONG_PER_ADDRESS, QUARTER)
    count("wrong name", name, WRONG_PER_NAME, QUARTER)
    # Phones like to start with a capital letter, so "Asha" finds "asha".
    found = list(User.objects.filter(username__iexact=username, is_guest=False, is_demo=False)[:9])
    exact = [user.username for user in found if user.username == username or len(found) == 1]
    user = authenticate(request, username=exact[0] if exact else "", password=password)
    if not isinstance(user, User):
        raise Refused(400, "wrong_sign_in", "The username or the password is wrong.")
    uncount("wrong name", name)
    uncount("wrong address", place)
    return user


def sign_in_to(request: HttpRequest, account: User) -> None:
    """Signs in. A guest's things come along; a demo's never do."""
    if isinstance(request.user, User) and request.user.is_guest:
        move_guest(request.user, account)
        account.refresh_from_db()
    enter(request, account)


def save_account(request: HttpRequest, user: User, username: str, password: str) -> User:
    """Gives the guest, or an account with only Google, a username and a password."""
    if user.is_demo:
        raise Refused(422, "invalid", "A demo cannot be saved.")
    # The answer says whether a name is taken, so nobody may go through a list of names.
    count("save", user.pk, SAVES, QUARTER)
    count("save address", address(request), SAVES_PER_ADDRESS, QUARTER)
    if not has_username(user):
        _check_new(user, username, password)
        hashed = make_password(password)
        try:
            with transaction.atomic():
                user = lock(user)
                if not has_username(user):
                    user.username, user.password, user.is_guest = username, hashed, False
                    user.save(update_fields=["username", "password", "is_guest", "updated_at"])
                    stay(request, user)
        except IntegrityError as error:
            raise _taken() from error
    # Also when the same was sent before and the answer got lost.
    if user.username != username or not user.check_password(password):
        raise _taken()
    return user


def _check_new(user: User, username: str, password: str) -> None:
    reserved = username.lower().startswith(NOT_CHOSEN)
    if reserved or User.objects.filter(username__iexact=username).exclude(pk=user.pk).exists():
        raise _taken()
    try:
        validate_password(password, User(username=username, first_name=user.first_name))
    except ValidationError as error:
        raise Refused(422, "weak_password", " ".join(error.messages), "password") from error


def _taken() -> Refused:
    return Refused(409, "username_taken", "This username is taken.", "username")


def enter_with_google(request: HttpRequest, person: Person, language: str) -> User:
    """Links Google to who is signed in, or signs in to the account that has it already."""
    try:
        return _enter_with_google(request, person, language)
    except IntegrityError:  # the same call arrived twice at once, and the other one was first
        return _enter_with_google(request, person, language)


def _enter_with_google(request: HttpRequest, person: Person, language: str) -> User:
    google_sub, name = person.sub, tidy(person.name)[:NAME_LENGTH]
    current = request.user if isinstance(request.user, User) and not request.user.is_demo else None
    if current and current.google_sub not in (None, google_sub):
        raise Refused(409, "other_google", "This account has another Google account already.")
    known = User.objects.filter(google_sub=google_sub).first()
    if current and not current.is_guest and known and known != current:
        raise Refused(409, "other_google", "This Google account belongs to another account.")
    if known and not known.is_active:
        raise Refused(400, "google_refused", "This account is closed.")
    if known:
        sign_in_to(request, known)
        return known
    with transaction.atomic():
        if current:
            user = lock(current)
            user.google_sub, user.is_guest = google_sub, False
            user.first_name = user.first_name or name
            user.save(update_fields=["google_sub", "is_guest", "first_name", "updated_at"])
        else:
            user = User.objects.create_user(
                username_for(uuid.uuid4()),
                google_sub=google_sub,
                first_name=name,
                language=language,
            )
    enter(request, user)
    return user
