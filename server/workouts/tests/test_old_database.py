"""A database that an older version has used."""

from importlib import import_module

import pytest
from django.db import connection

from accounts.models import User
from conftest import phone_of


@pytest.mark.django_db(transaction=True)
def test_people_can_be_deleted_where_the_old_voice_kept_their_names():
    user = User.objects.create_user("asha")
    with connection.cursor() as cursor:
        cursor.execute(
            "CREATE TABLE voice_voiceclip (user_id bigint NOT NULL REFERENCES accounts_user (id))"
        )
        cursor.execute("INSERT INTO voice_voiceclip (user_id) VALUES (%s)", [user.pk])
    [drop] = import_module("workouts.migrations.0003_no_voice_table").Migration.operations
    with connection.schema_editor() as editor:
        drop.database_forwards("workouts", editor, None, None)
        drop.database_forwards("workouts", editor, None, None)  # nothing there, as in a new one
    assert phone_of(user).ask("DELETE", "/me").status_code == 204
    assert not User.objects.exists()
