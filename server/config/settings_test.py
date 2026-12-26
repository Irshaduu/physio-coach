"""Settings for the tests and the type checker: local mode, nothing slow, nothing outside."""

import os

os.environ.setdefault("LOCAL_DEVELOPMENT", "1")
os.environ["VOICE_MAKER"] = "fake"

from config.settings import *  # noqa: F403

DEBUG = False
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # fast; tests only
