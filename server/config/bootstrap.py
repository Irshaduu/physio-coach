from django.http import HttpRequest
from ninja import Router, Schema

from accounts.schemas import Me
from config.problems import NotBuilt, answers
from history.schemas import SessionTotal
from workouts.schemas import ListRow, Workout

router = Router()

# Named here, because inside the class "list" is a field.
Rows = list[ListRow]
Totals = list[SessionTotal]


class Bootstrap(Schema):
    """Everything of mine. `workouts` holds my own and the ready-made ones in my list."""

    me: Me
    workouts: list[Workout]
    list: Rows
    sessions: Totals


@router.get("/bootstrap", response=answers(Bootstrap))
def bootstrap(request: HttpRequest) -> Bootstrap:
    raise NotBuilt
