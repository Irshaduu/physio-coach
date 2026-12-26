"""Text that people type."""

from typing import Annotated

from pydantic import BeforeValidator


def _tidy(value: object) -> object:
    if not isinstance(value, str):
        return value
    # PostgreSQL refuses the character with number 0. The joining marks that Malayalam needs stay.
    return "".join(c for c in value if c == "\n" or (c >= " " and c != "\x7f")).strip()


# Without spaces around it and without control characters. The limits count what is left.
Text = Annotated[str, BeforeValidator(_tidy)]
