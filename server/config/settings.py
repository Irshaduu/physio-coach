"""Settings. Everything that differs between machines comes from the environment.

Production is the default: without SECRET_KEY, DATABASE_URL and ALLOWED_HOSTS the server refuses
to start. LOCAL_DEVELOPMENT=1 switches on defaults that work on a developer's machine;
server/manage.py and the tests set it by themselves.
"""

import os
from pathlib import Path

from django.utils.csp import CSP

from config.environment import database, is_local, required

SERVER = Path(__file__).resolve().parent.parent
TOP = SERVER.parent
LOCAL = is_local()

SECRET_KEY = required("SECRET_KEY", local="local-development-only-and-never-used-on-a-host")
DEBUG = os.environ.get("DEBUG", "1" if LOCAL else "0") == "1"
ALLOWED_HOSTS = required("ALLOWED_HOSTS", local="*").split(",")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.messages",
    "django.contrib.sessions",
    "django.contrib.staticfiles",
    "ninja",
    "accounts",
    "workouts",
    "history",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "config.problems.guard",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [  # only the admin uses templates
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# --- Data ---

DATABASES = {
    "default": database(required("DATABASE_URL", local=f"sqlite:///{SERVER / 'db.sqlite3'}"))
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- Accounts ---

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in (
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    )
]
SESSION_COOKIE_AGE = 60 * 60 * 24 * 365  # signed in for a year
# New guests and demos from one address. Mobile networks put many people behind one address.
NEW_GUESTS_PER_HOUR = int(os.environ.get("NEW_GUESTS_PER_HOUR", "60"))

# --- Safety ---

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = not LOCAL
SECURE_HSTS_SECONDS = 0 if LOCAL else 60 * 60 * 24 * 365
SESSION_COOKIE_SECURE = not LOCAL
CSRF_COOKIE_SECURE = not LOCAL
CSRF_FAILURE_VIEW = "config.problems.csrf_failure"
# For the admin and the API. The app's own page gets its policy from vercel.json.
SECURE_CSP = {
    "default-src": [CSP.SELF],
    "img-src": [CSP.SELF, "data:"],
    "frame-ancestors": [CSP.NONE],
}
DATA_UPLOAD_MAX_MEMORY_SIZE = 256 * 1024  # JSON. Photos have their own limit
MAX_REQUEST_BYTES = 4_500_000  # anything. The host has the same limit

# --- The rest ---

LANGUAGE_CODE = "en"
TIME_ZONE = "UTC"
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = TOP / "web" / "dist" / "static"

# For signing in with Google. Without both the app hides the button.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")

# The AI that answers as Jessie: a model of Anthropic's, and the key for it. Without both there is
# none, and the app goes on with its ready answers. This is also the way to switch it off.
JESSIE_AI = os.environ.get("JESSIE_AI", "")
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
# A nickname of the developer that friends know. Who types it gets a welcome of its own from Jessie,
# and nobody else hears of it. So it is only on the host, and in no file here. Empty: none.
DEVELOPER_NICKNAME = os.environ.get("DEVELOPER_NICKNAME", "")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
