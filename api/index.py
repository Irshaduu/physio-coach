"""The server's front door on Vercel: every request to /api/ and /admin/ arrives here."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "server"))

from config.wsgi import application as app  # noqa: F401
