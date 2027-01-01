"""How often somebody may do something."""

import time

from django.db import connection
from django.http import HttpRequest

from config.problems import Refused

HOUR = 60 * 60
DAY = 24 * HOUR
QUARTER = 15 * 60
WRONG_PER_ADDRESS = 30  # passwords, and answers of Google, in a quarter of an hour

# One question to the database, so many tries at the same moment are all counted.
_COUNT = """
INSERT INTO accounts_counter (key, count, ends_at) VALUES (%s, 1, %s)
ON CONFLICT (key) DO UPDATE SET
    count = CASE WHEN accounts_counter.ends_at <= %s THEN 1 ELSE accounts_counter.count + 1 END,
    ends_at = CASE WHEN accounts_counter.ends_at <= %s
              THEN excluded.ends_at ELSE accounts_counter.ends_at END
RETURNING count
"""


def _key(what: str, who: object) -> str:
    return f"{what}:{who}"[:200]


def count(what: str, who: object, limit: int, seconds: int = HOUR) -> None:
    """Counts one more. Refuses it when there were more than `limit` since the first one."""
    now = int(time.time())
    with connection.cursor() as cursor:
        cursor.execute(_COUNT, [_key(what, who), now + seconds, now, now])
        [made] = cursor.fetchone()
    if made > limit:
        raise Refused(429, "too_many", "Too many tries. Wait a little.")


def uncount(what: str, who: object) -> None:
    """Takes one back, because it turned out to be fine."""
    with connection.cursor() as cursor:
        cursor.execute(
            "UPDATE accounts_counter SET count = count - 1 WHERE key = %s AND count > 0",
            [_key(what, who)],
        )


def address(request: HttpRequest) -> str:
    """Where a request comes from.

    The host's proxy adds the last address in X-Forwarded-For. The ones before it are whatever the
    visitor wrote.
    """
    last = request.headers.get("X-Forwarded-For", "").rpartition(",")[2].strip()
    return last or request.META.get("REMOTE_ADDR", "")
