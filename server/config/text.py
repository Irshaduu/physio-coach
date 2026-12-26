"""Text that people type."""

from typing import Annotated
from unicodedata import normalize

from pydantic import BeforeValidator


def _tidy(value: object) -> object:
    if not isinstance(value, str):
        return value
    # One way of writing each letter, whatever the keyboard sends.
    return normalize("NFC", "".join(filter(_can_be_stored, value))).strip()


def _can_be_stored(c: str) -> bool:
    """No control characters, and no half of an emoji that was cut in two.

    The joining marks that Malayalam needs stay.
    """
    return c == "\n" or (c >= " " and c != "\x7f" and not "\ud800" <= c <= "\udfff")


# Without spaces around it and without control characters. The limits count what is left.
Text = Annotated[str, BeforeValidator(_tidy)]
