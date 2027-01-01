from django.conf import settings
from django.http import HttpRequest
from django.views.decorators.csrf import csrf_protect
from ninja import Router
from ninja.decorators import decorate_view

from accounts.limits import DAY, address, count
from config.problems import answers
from jessie.ai import resting, think
from jessie.schemas import Answer, Question

router = Router()

# Questions in a day. A talk with four of them costs about four cents. Above these she has only her
# ready answers, so they are made for a robot, and not for somebody who talks a whole evening.
FROM_ONE_ADDRESS = 100
OF_ALL = 300


@router.post("/jessie", auth=None, response=answers(Answer, 503))
@decorate_view(csrf_protect)
def ask_jessie(request: HttpRequest, data: Question) -> Answer:
    """Her answer to what somebody has typed. 503: there is no AI now, or it does not answer.

    Who only asks needs no account, also none as a guest. So the first answer comes sooner, and
    there is less to keep.
    """
    if not (settings.JESSIE_AI and settings.ANTHROPIC_API_KEY):
        raise resting()
    count("question from", address(request), FROM_ONE_ADDRESS, DAY)
    count("questions", "all", OF_ALL, DAY)
    return think(data)
