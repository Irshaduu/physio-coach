"""The API: one place that joins the parts. Each part has its own api.py and schemas.py."""

from django.http import HttpRequest
from django.views.decorators.csrf import ensure_csrf_cookie
from ninja import NinjaAPI, Schema, Status
from ninja.decorators import decorate_view
from ninja.operation import Operation
from ninja.security import django_auth

from accounts.api import router as accounts
from config.bootstrap import router as bootstrap
from config.problems import add_problem_handlers
from history.api import router as history
from jessie.api import router as jessie
from workouts.api import router as workouts


class Api(NinjaAPI):
    def get_openapi_operation_id(self, operation: Operation) -> str:
        return operation.view_func.__name__


api = Api(title="Physio Jessie", version="1", auth=django_auth, docs_url=None, openapi_url=None)
add_problem_handlers(api)


class Health(Schema):
    ok: bool


@api.get("/health", auth=None, response=Health, tags=["server"])
def health(request: HttpRequest) -> dict[str, bool]:
    """Is the server up? It never touches the database, which would wake it."""
    return {"ok": True}


@api.get("/csrf", auth=None, response={204: None}, tags=["server"])
@decorate_view(ensure_csrf_cookie)
def csrf(request: HttpRequest) -> Status[None]:
    """Sets the cookie whose value every write sends back as the X-CSRFToken header."""
    return Status(204, None)


api.add_router("", accounts, tags=["accounts"])
api.add_router("", bootstrap, tags=["bootstrap"])
api.add_router("", workouts, tags=["workouts"])
api.add_router("", history, tags=["history"])
api.add_router("", jessie, tags=["jessie"])
