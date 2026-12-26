"""How the API says that something is wrong: always the same shape, always with a code."""

from collections.abc import Callable
from typing import Any, Literal

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from ninja import NinjaAPI, Schema
from ninja.errors import AuthenticationError, HttpError, ValidationError

Code = Literal[
    # Any address
    "signed_out",
    "csrf",
    "not_found",
    "too_large",
    "invalid",
    "too_many",
    "server_error",
    "not_built",
    # Accounts
    "saved",
    "google_refused",
    "other_google",
    "username_taken",
    "weak_password",
    "wrong_sign_in",
    # Photos and voice
    "not_a_photo",
    "voice_unavailable",
]


class Problem(Schema):
    code: Code
    detail: str
    field: str | None = None


class Refused(Exception):
    """Raise this anywhere in the server. The phone gets a Problem."""

    def __init__(self, status: int, code: Code, detail: str, field: str | None = None) -> None:
        super().__init__(detail)
        self.status = status
        self.problem = Problem(code=code, detail=detail, field=field)


class NotBuilt(Refused):
    """The address exists, its work does not yet."""

    def __init__(self) -> None:
        super().__init__(501, "not_built", "This part of the server is not built yet.")


def answers(good: Any, *own: int, status: int = 200) -> dict[int, Any]:
    """What an address can answer: `good`, the problems any address can give, and its own."""
    return {status: good} | dict.fromkeys(sorted({401, 403, 413, 422, 429, *own}), Problem)


TOO_LARGE = Problem(code="too_large", detail="That is too much at once.")


def _json(problem: Problem, status: int) -> JsonResponse:
    return JsonResponse(problem.model_dump(), status=status)


def refuse_large(get_response: Callable[[HttpRequest], Any]) -> Callable[[HttpRequest], Any]:
    """Middleware: says no to a huge upload before any of it is read."""

    def answer(request: HttpRequest) -> Any:
        size = request.META.get("CONTENT_LENGTH") or ""
        if size.isdigit() and int(size) > settings.MAX_REQUEST_BYTES:
            return _json(TOO_LARGE, 413)
        return get_response(request)

    return answer


def csrf_failure(request: HttpRequest, reason: str = "") -> HttpResponse:
    """Django's answer to a write without the CSRF token (settings.CSRF_FAILURE_VIEW)."""
    return _json(Problem(code="csrf", detail="Fetch /api/csrf and send its token."), 403)


def add_problem_handlers(api: NinjaAPI) -> None:
    @api.exception_handler(Refused)
    def refused(request: HttpRequest, error: Refused) -> HttpResponse:
        return _json(error.problem, error.status)

    @api.exception_handler(AuthenticationError)
    def signed_out(request: HttpRequest, error: AuthenticationError) -> HttpResponse:
        return _json(Problem(code="signed_out", detail="Sign in first."), 401)

    @api.exception_handler(ValidationError)
    def invalid(request: HttpRequest, error: ValidationError) -> HttpResponse:
        first = error.errors[0]
        # The place looks like ("body", "data", "name"). The phone wants "name".
        place = [str(part) for part in first["loc"] if part not in {"body", "data", "path"}]
        return _json(
            Problem(code="invalid", detail=first["msg"], field=".".join(place) or None), 422
        )

    @api.exception_handler(HttpError)
    def http_error(request: HttpRequest, error: HttpError) -> HttpResponse:
        if error.status_code == 403:  # Ninja's own CSRF check
            return csrf_failure(request)
        code: Code = "invalid" if error.status_code < 500 else "server_error"
        return _json(Problem(code=code, detail=str(error)), error.status_code)

    @api.exception_handler(Http404)
    def not_found(request: HttpRequest, error: Http404) -> HttpResponse:
        return _json(Problem(code="not_found", detail="There is nothing here."), 404)

    @api.exception_handler(RequestDataTooBig)
    def too_large(request: HttpRequest, error: RequestDataTooBig) -> HttpResponse:
        return _json(TOO_LARGE, 413)
