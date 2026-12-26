import uuid

from ninja import Router

from accounts.people import SignedIn
from config.problems import answers
from history.mine import save_session
from history.schemas import SessionIn, SessionTotal

router = Router()


@router.put("/sessions/{id}", response=answers(SessionTotal, 404))
def put_session(request: SignedIn, id: uuid.UUID, data: SessionIn) -> SessionTotal:
    """Stores a session that has ended. If it is stored already, the answer is what is stored."""
    return save_session(request.user, id, data)
