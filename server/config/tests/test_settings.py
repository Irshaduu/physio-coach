import os
import subprocess
import sys

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.environment import database
from config.settings import SERVER

PRODUCTION = {
    "SECRET_KEY": "made-up-for-this-test",
    "DATABASE_URL": "postgresql://user:pass@db.example/app?sslmode=require",
    "ALLOWED_HOSTS": "physio.example",
}


def start(environment: dict[str, str]) -> subprocess.CompletedProcess[str]:
    """Loads the settings in a fresh Python that knows nothing but `environment`."""
    show = "import config.settings as s; print(s.DEBUG, s.SESSION_COOKIE_SECURE, s.ALLOWED_HOSTS)"
    return subprocess.run(  # noqa: S603
        [sys.executable, "-c", show],
        cwd=SERVER,
        env={"PATH": os.environ["PATH"], **environment},
        capture_output=True,
        text=True,
        check=False,
    )


def test_production_starts_with_all_settings_and_is_safe():
    assert start(PRODUCTION).stdout.strip() == "False True ['physio.example']"


@pytest.mark.parametrize("missing", list(PRODUCTION))
def test_production_does_not_start_without(missing: str):
    result = start({name: value for name, value in PRODUCTION.items() if name != missing})
    assert result.returncode != 0
    assert f"{missing} is missing" in result.stderr


def test_local_development_starts_with_nothing():
    assert start({"LOCAL_DEVELOPMENT": "1"}).stdout.strip() == "True False ['*']"


def test_database_address():
    parsed = database("postgresql://me:p%40ss@db.example:5433/app?sslmode=require")
    assert parsed["USER"] == "me"
    assert parsed["PASSWORD"] == "p@ss"
    assert (parsed["HOST"], parsed["PORT"], parsed["NAME"]) == ("db.example", "5433", "app")
    assert parsed["OPTIONS"] == {"sslmode": "require"}


def test_database_address_on_this_machine():
    assert database("postgresql://postgres@/postgres?host=/run/pg")["HOST"] == "/run/pg"


@pytest.mark.parametrize("path", ["/srv/a b.sqlite3", "C:/Users/me/a.sqlite3"])
def test_a_file_for_development(path: str):
    assert database(f"sqlite:///{path}")["NAME"] == path


def test_no_other_databases():
    with pytest.raises(ImproperlyConfigured):
        database("mysql://db.example/app")
