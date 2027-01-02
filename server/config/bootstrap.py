from django.db import transaction
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from ninja import Router, Schema

from accounts.models import User
from accounts.people import SignedIn, me, renew
from accounts.schemas import Me
from config.problems import Refused, answers
from history.mine import totals
from history.schemas import SessionTotal
from workouts.mine import described, my_list
from workouts.models import Workout as Workouts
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
@transaction.atomic
def bootstrap(request: SignedIn, response: HttpResponse) -> Bootstrap:
    user = request.user
    # Other changes wait after this, so everything below is from the same moment.
    if not User.objects.filter(pk=user.pk).update(last_seen_at=timezone.now()):
        raise Refused(401, "signed_out", "Sign in first.")  # deleted a moment ago
    renew(request, response)
    in_my_list = user.list_items.values("workout_id")
    return Bootstrap(
        me=me(user),
        workouts=described(Workouts.objects.filter(Q(owner=user) | Q(pk__in=in_my_list)), user),
        list=my_list(user),
        sessions=totals(user.workout_sessions.all()),
    )
