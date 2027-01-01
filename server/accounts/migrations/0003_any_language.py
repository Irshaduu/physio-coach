from django.db import migrations, models


class Migration(migrations.Migration):
    """The list of languages is on the phone only. Nothing changes in the table."""

    dependencies = [("accounts", "0002_counter")]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="language",
            field=models.CharField(default="en", max_length=2),
        ),
    ]
