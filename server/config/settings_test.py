"""Settings for the tests and the type checker: local mode, nothing slow, nothing outside."""

import os
import tempfile

os.environ.setdefault("LOCAL_DEVELOPMENT", "1")
os.environ["VOICE_MAKER"] = "fake"

from config.settings import *  # noqa: F403

DEBUG = False
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # fast; tests only

if "sqlite3" in DATABASES["default"]["ENGINE"]:  # noqa: F405
    # A file, as in development: tests that send several requests at once cannot share memory.
    DATABASES["default"]["TEST"] = {  # noqa: F405
        "NAME": f"{tempfile.gettempdir()}/physiocoach-tests-{os.getpid()}.sqlite3"
    }
