from django.conf import settings
from django.db import models
from django.db.models import Q

from config.stamps import Stamped
from workouts.models import DESCRIPTION_LENGTH, Workout


class VoiceClip(Stamped):
    """A Malayalam clip that belongs to somebody's workout, or to their name.

    `text` is what it says. When the workout says something else now, the clip is made again.
    """

    class Part(models.TextChoices):
        NAME = "name"
        DESCRIPTION = "description"
        PERSON = "person"

    workout = models.ForeignKey(
        Workout, on_delete=models.CASCADE, related_name="voice_clips", null=True, blank=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="voice_clips",
        null=True,
        blank=True,
    )
    part = models.CharField(max_length=11, choices=Part)
    text = models.CharField(max_length=DESCRIPTION_LENGTH)
    audio = models.BinaryField()

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(
                    workout__isnull=False, user__isnull=True, part__in=["name", "description"]
                )
                | Q(workout__isnull=True, user__isnull=False, part="person"),
                name="clip_of_a_workout_or_of_a_person",
            ),
            models.UniqueConstraint(fields=["workout", "part"], name="one_clip_per_workout_part"),
            models.UniqueConstraint(fields=["user", "part"], name="one_clip_per_person"),
        ]

    def __str__(self) -> str:
        return f"{self.part}: {self.text}"
