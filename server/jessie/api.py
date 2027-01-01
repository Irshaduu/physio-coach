from django.conf import settings
from django.http import HttpRequest
from ninja import Router

from accounts.limits import DAY, address, count
from accounts.people import SignedIn
from config.problems import answers
from jessie.ai import resting, think
from jessie.schemas import Answer, Question

router = Router()

# Questions in a day. Each costs about a tenth of a cent.
OF_ONE_PERSON = 20
FROM_ONE_ADDRESS = 50  # a family, or somebody who always comes back as a new guest
OF_ALL = 100


@router.post("/jessie", response=answers(Answer, 503))
def ask_jessie(request: SignedIn, data: Question) -> Answer:
    """Her answer to what somebody has typed. 503: there is no AI now, or it does not answer."""
    key = _key(request)
    if not (settings.JESSIE_AI and key):
        raise resting()
    count("question", request.user.pk, OF_ONE_PERSON, DAY)
    count("question from", address(request), FROM_ONE_ADDRESS, DAY)
    count("questions", "all", OF_ALL, DAY)
    return think(data, key)


def _key(request: HttpRequest) -> str:
    """On the host every request brings one along, for less than an hour. Else it is a setting."""
    return settings.AI_GATEWAY_API_KEY or request.headers.get("X-Vercel-Oidc-Token", "")
