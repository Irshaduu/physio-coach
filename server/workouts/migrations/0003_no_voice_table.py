from django.db import migrations


class Migration(migrations.Migration):
    """The voice is recorded and comes with the app since December 2026. Where an older version has
    run, its table still points at people and exercises, and neither could be deleted any more."""

    dependencies = [("workouts", "0002_both_sides")]

    operations = [
        migrations.RunSQL("DROP TABLE IF EXISTS voice_voiceclip", migrations.RunSQL.noop),
    ]
