from django.http import HttpRequest
from django.views.decorators.csrf import csrf_protect
from ninja import Router, Status
from ninja.decorators import decorate_view

from accounts.schemas import GoogleIn, GuestIn, GuestOut, Me, MeChange, SaveIn, SignInIn
from config.problems import NotBuilt, answers

router = Router()

# Ninja checks the CSRF token only where somebody has to be signed in. The addresses with
# auth=None check it themselves, or another website could sign a visitor in to a stranger's account.


@router.post("/auth/guest", auth=None, response=answers(GuestOut, 409))
@decorate_view(csrf_protect)
def guest(request: HttpRequest, data: GuestIn) -> GuestOut:
    """Makes the guest, or signs in the one with this id and secret. Safe to repeat."""
    raise NotBuilt


@router.post("/auth/google", auth=None, response=answers(Me, 400, 409))
@decorate_view(csrf_protect)
def google(request: HttpRequest, data: GoogleIn) -> Me:
    """Signs in with Google, or links Google to whoever is signed in."""
    raise NotBuilt


@router.post("/auth/save", response=answers(Me, 409))
def save(request: HttpRequest, data: SaveIn) -> Me:
    """Turns the guest into a real account."""
    raise NotBuilt


@router.post("/auth/sign-in", auth=None, response=answers(Me, 400))
@decorate_view(csrf_protect)
def sign_in(request: HttpRequest, data: SignInIn) -> Me:
    """A wrong password is 400, never 401: to the phone, 401 means "sign in again"."""
    raise NotBuilt


@router.post("/auth/sign-out", response=answers(None, status=204))
def sign_out(request: HttpRequest) -> Status[None]:
    raise NotBuilt


@router.patch("/me", response=answers(Me))
def change_me(request: HttpRequest, data: MeChange) -> Me:
    raise NotBuilt


@router.delete("/me", response=answers(None, status=204))
def delete_me(request: HttpRequest) -> Status[None]:
    """Deletes the account and everything that belongs to it."""
    raise NotBuilt


@router.post("/demo", auth=None, response=answers(Me))
@decorate_view(csrf_protect)
def demo(request: HttpRequest) -> Me:
    """An account for a visitor, with ten days of sample history. Deleted after a day."""
    raise NotBuilt
