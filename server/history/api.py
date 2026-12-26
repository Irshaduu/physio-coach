import uuid

from django.http import HttpRequest
from ninja import Router

from config.problems import NotBuilt, answers
from history.schemas import SessionIn, SessionTotal

router = Router()


@router.put("/sessions/{id}", response=answers(SessionTotal, 404))
def put_session(request: HttpRequest, id: uuid.UUID, data: SessionIn) -> SessionTotal:
    """Stores a session that has ended. If it is stored already, the answer is what is stored."""
    raise NotBuilt
