"""Reading settings from the environment. Nothing else in the server reads it."""

import os
from typing import Any
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured


def is_local() -> bool:
    """True only where somebody said so. Without it the server behaves as in production."""
    return os.environ.get("LOCAL_DEVELOPMENT") == "1"


def required(name: str, local: str) -> str:
    """The setting `name`. `local` stands in for it in local development, and only there."""
    value = os.environ.get(name, "")
    if value:
        return value
    if is_local():
        return local
    raise ImproperlyConfigured(f"{name} is missing. The server does not start without it.")


def database(url: str) -> dict[str, Any]:
    """Django's settings for an address such as postgresql://user:password@host/name.

    For development and tests also a file: sqlite:////full/path, or sqlite:///C:/path on Windows.
    """
    if url.startswith("sqlite:///"):
        return {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": url.removeprefix("sqlite:///"),
            # Several requests at once wait for each other instead of failing.
            "OPTIONS": {
                "transaction_mode": "IMMEDIATE",
                "timeout": 20,
                "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;",
            },
        }
    parts = urlsplit(url)
    if parts.scheme not in {"postgres", "postgresql"}:
        raise ImproperlyConfigured("DATABASE_URL must start with postgresql://")
    options = dict(parse_qsl(parts.query))
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parts.path.lstrip("/")),
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "HOST": options.pop("host", parts.hostname or ""),
        "PORT": options.pop("port", str(parts.port or "")),
        "OPTIONS": options,
        # A new connection for every request. The free database falls asleep between visits, and
        # a kept connection would be dead afterwards.
        "CONN_MAX_AGE": 0,
        # The host's connection pool cannot keep a cursor open between two queries.
        "DISABLE_SERVER_SIDE_CURSORS": True,
    }
