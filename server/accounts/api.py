from django.contrib.auth import logout
from django.db import transaction
from django.http import HttpRequest, HttpResponse
from django.views.decorators.csrf import csrf_protect
from ninja import Router, Status
from ninja.decorators import decorate_view

from accounts.cleaning import DEMO_DAYS, clean_up
from accounts.demo import make_demo
from accounts.google import come_back, forget, go, person_of
from accounts.guests import count_new_guest, enter_as_guest
from accounts.models import User
from accounts.people import SignedIn, enter, lock, me
from accounts.schemas import DemoIn, GoogleIn, GuestIn, GuestOut, Me, MeChange, SaveIn, SignInIn
from accounts.sign_in import check_password, enter_with_google, save_account, sign_in_to
from config.problems import answers

router = Router()

# Ninja checks the CSRF token only where somebody has to be signed in. The addresses with
# auth=None check it themselves, or another website could sign a visitor in to a stranger's account.


@router.post("/auth/guest", auth=None, response=answers(GuestOut, 409))
@decorate_view(csrf_protect)
def guest(request: HttpRequest, data: GuestIn) -> GuestOut:
    """Makes the guest, or signs in the one with this id and secret. Safe to repeat."""
    user, created = enter_as_guest(request, data.id, data.secret, data.language)
    return GuestOut(me=me(user), created=created)


# The browser itself opens these two, so they are not in the description of the API.
@router.get("/auth/google/start", auth=None, include_in_schema=False)
def google_start(request: HttpRequest) -> HttpResponse:
    return go(request)


@router.get("/auth/google/return", auth=None, include_in_schema=False)
def google_return(request: HttpRequest) -> HttpResponse:
    return come_back(request)


@router.post("/auth/google", auth=None, response=answers(Me, 400, 409))
@decorate_view(csrf_protect)
def google(request: HttpRequest, data: GoogleIn) -> Me:
    """Signs in whoever Google has just named, or links Google to whoever is signed in."""
    return me(enter_with_google(request, person_of(request), data.language))


@router.post("/auth/save", response=answers(Me, 409))
def save(request: SignedIn, data: SaveIn) -> Me:
    """Turns the guest into a real account."""
    return me(save_account(request, request.user, data.username, data.password))


@router.post("/auth/sign-in", auth=None, response=answers(Me, 400))
@decorate_view(csrf_protect)
def sign_in(request: HttpRequest, data: SignInIn) -> Me:
    """A wrong password is 400, never 401: to the phone, 401 means "sign in again"."""
    account = check_password(request, data.username, data.password)
    sign_in_to(request, account)
    return me(account)


@router.post("/auth/sign-out", response=answers(None, status=204))
def sign_out(request: HttpRequest, response: HttpResponse, again: bool = False) -> Status[None]:
    """`again`: the app asks a question first, and then the same person comes in again."""
    logout(request)
    if not again:
        forget(response)
    return Status(204, None)


@router.patch("/me", response=answers(Me))
def change_me(request: SignedIn, data: MeChange) -> Me:
    with transaction.atomic():
        user = lock(request.user)
        if data.name is not None:
            user.first_name = data.name
        if data.language is not None:
            user.language = data.language
        if data.daily_goal is not None:
            user.daily_goal = data.daily_goal
        user.save(update_fields=["first_name", "language", "daily_goal", "updated_at"])
    return me(user)


@router.delete("/me", response=answers(None, status=204))
def delete_me(request: SignedIn, response: HttpResponse) -> Status[None]:
    """Deletes the account and everything that belongs to it."""
    with transaction.atomic():
        lock(request.user).delete()
    logout(request)
    forget(response)
    return Status(204, None)


@router.post("/demo", auth=None, response=answers(Me))
@decorate_view(csrf_protect)
def demo(request: HttpRequest, data: DemoIn | None = None) -> Me:
    """An account for a visitor, with ten days of sample history. Deleted after a day."""
    if isinstance(request.user, User) and request.user.is_demo:
        return me(request.user)
    count_new_guest(request)
    user = make_demo(data.utc_offset_minutes) if data else make_demo()
    clean_up()
    enter(request, user)
    request.session.set_expiry(DEMO_DAYS * 24 * 60 * 60)
    return me(user)
