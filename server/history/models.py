from django.conf import settings
from django.db import models
from django.db.models import Q

from config.stamps import Stamped
from workouts.models import NAME_LENGTH, REPS, Workout

MOST_REPS = 2 * REPS[1]  # of one workout in a session: first one side, then the other


class WorkoutSession(Stamped):
    """One run, from Start to the end. It arrives once, when it has ended, and never changes."""

    class Status(models.TextChoices):
        FINISHED = "finished"
        STOPPED = "stopped"

    id = models.UUIDField(primary_key=True)  # made on the phone
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="workout_sessions"
    )
    started_at = models.DateTimeField()
    # The phone's clock at the start: with it, the day and the hour are the person's own.
    utc_offset_minutes = models.SmallIntegerField()
    ended_at = models.DateTimeField()
    status = models.CharField(max_length=10, choices=Status)
    daily_goal = models.PositiveSmallIntegerField()  # a copy: a new goal never changes old days

    class Meta:
        ordering = ["-started_at"]
        indexes = [models.Index(fields=["user", "started_at"], name="session_user_started")]
        constraints = [
            models.CheckConstraint(
                condition=Q(daily_goal__gte=1, daily_goal__lte=3), name="session_daily_goal_1_to_3"
            ),
            models.CheckConstraint(
                condition=Q(utc_offset_minutes__gte=-840, utc_offset_minutes__lte=840),
                name="session_offset_within_14_hours",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.started_at:%Y-%m-%d %H:%M} {self.status}"


class SessionItem(Stamped):
    """One workout inside a session, with its own copy of the name and the numbers."""

    session = models.ForeignKey(WorkoutSession, on_delete=models.CASCADE, related_name="items")
    position = models.PositiveSmallIntegerField()
    workout = models.ForeignKey(Workout, on_delete=models.SET_NULL, null=True, blank=True)
    name = models.CharField(max_length=NAME_LENGTH)
    target_reps = models.PositiveSmallIntegerField()
    hold_seconds = models.PositiveSmallIntegerField()
    done_reps = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["session", "position"], name="one_item_per_position"),
            models.CheckConstraint(
                condition=Q(target_reps__gte=1, target_reps__lte=MOST_REPS)
                & Q(done_reps__gte=0, done_reps__lte=MOST_REPS),
                name="session_item_reps_in_range",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name}: {self.done_reps} of {self.target_reps}"
