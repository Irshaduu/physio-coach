from django.db import migrations, models


class Migration(migrations.Migration):
    """The phone has the texts of the ready-made workouts in every language. The server needs none but
    the English ones, for the admin.

    The version before this one reads these columns, and nothing was online yet when they went. The
    empty default is for the way back: `migrate workouts 0003`.
    """

    dependencies = [("workouts", "0003_no_voice_table")]

    operations = [
        migrations.AlterField(
            model_name="bodypart",
            name="name_ml",
            field=models.CharField(default="", max_length=40),
        ),
        migrations.RemoveField(model_name="bodypart", name="name_ml"),
        migrations.RemoveField(model_name="workout", name="description_ml"),
        migrations.RemoveField(model_name="workout", name="name_ml"),
    ]
