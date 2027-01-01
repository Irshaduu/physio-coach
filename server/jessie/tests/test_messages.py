from typing import get_args

from jessie.schemas import Alarm, Question
from jessie.tests.messages import MESSAGES, question


def test_every_message_can_be_asked():
    """No test asks the AI: that costs money, and somebody has to read what she says."""
    assert len({each["id"] for each in MESSAGES}) == len(MESSAGES)
    for message in MESSAGES:
        assert message["alarm"] in get_args(Alarm)
        for words in message["turns"]:
            Question.model_validate(question(message, words, []))
