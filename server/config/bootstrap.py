from django.db.models import Q
from django.utils import timezone
from ninja import Router, Schema

from accounts.models import User
from accounts.people import SignedIn, me
from accounts.schemas import Me
from config.problems import answers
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
def bootstrap(request: SignedIn) -> Bootstrap:
    user = request.user
    User.objects.filter(pk=user.pk).update(last_seen_at=timezone.now())
    request.session.modified = True  # signed in for another year from now
    in_my_list = user.list_items.values("workout_id")
    return Bootstrap(
        me=me(user),
        workouts=described(Workouts.objects.filter(Q(owner=user) | Q(pk__in=in_my_list)), user),
        list=my_list(user),
        sessions=totals(user.workout_sessions.all()),
    )
