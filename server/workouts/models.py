from django.conf import settings
from django.db import models
from django.db.models import Q

from config.stamps import Stamped

NAME_LENGTH = 80
DESCRIPTION_LENGTH = 300
REPS = (1, 50)
HOLD_SECONDS = (1, 120)
REST_SECONDS = (0, 120)


def _between(field: str, limits: tuple[int, int]) -> Q:
    # "Not empty" is said on purpose: a database check lets an empty value through.
    return Q(**{f"{field}__isnull": False, f"{field}__gte": limits[0], f"{field}__lte": limits[1]})


class BodyPart(Stamped):
    """The sections of the ready-made workouts, such as "knee". An own workout may name one too."""

    id = models.SlugField(primary_key=True, max_length=20)
    name = models.CharField(max_length=40)
    name_ml = models.CharField(max_length=40)
    position = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["position"]

    def __str__(self) -> str:
        return self.name


class Workout(Stamped):
    """What a movement is, such as "Wrist curl". How somebody does it is on their ListItem.

    With an owner it is somebody's own. Without one it is ready-made and for everybody.
    """

    id = models.UUIDField(primary_key=True)  # made on the phone, or fixed in shared/library/
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="workouts",
        null=True,
        blank=True,
    )
    body_part = models.ForeignKey(BodyPart, on_delete=models.PROTECT, null=True, blank=True)
    name = models.CharField(max_length=NAME_LENGTH)
    description = models.CharField(max_length=DESCRIPTION_LENGTH, blank=True)

    # Ready-made ones only.
    name_ml = models.CharField(max_length=NAME_LENGTH, blank=True)
    description_ml = models.CharField(max_length=DESCRIPTION_LENGTH, blank=True)
    static_photo = models.CharField(max_length=100, blank=True, help_text="/library/quad-set.svg")
    suggested_reps = models.PositiveSmallIntegerField(null=True, blank=True)
    suggested_hold_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    suggested_rest_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    suggested_both_sides = models.BooleanField(null=True, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=~Q(name=""), name="workout_has_a_name"),
            models.CheckConstraint(
                condition=Q(
                    owner__isnull=False,
                    suggested_reps__isnull=True,
                    suggested_hold_seconds__isnull=True,
                    suggested_rest_seconds__isnull=True,
                    suggested_both_sides__isnull=True,
                )
                | (
                    Q(owner__isnull=True, suggested_both_sides__isnull=False)
                    & _between("suggested_reps", REPS)
                    & _between("suggested_hold_seconds", HOLD_SECONDS)
                    & _between("suggested_rest_seconds", REST_SECONDS)
                ),
                name="workout_suggests_numbers_only_if_ready_made",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class WorkoutPhoto(Stamped):
    """The picture of somebody's own workout. Only workouts/photos.py touches this table."""

    workout = models.OneToOneField(
        Workout, on_delete=models.CASCADE, primary_key=True, related_name="photo"
    )
    image = models.BinaryField()
    version = models.PositiveIntegerField(default=1)  # a new picture gets a new address

    def __str__(self) -> str:
        return f"Photo {self.version} of {self.workout_id}"


class ListItem(Stamped):
    """One row of somebody's list: which workout, where in the list, and how they do it."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="list_items"
    )
    workout = models.ForeignKey(Workout, on_delete=models.CASCADE, related_name="list_items")
    position = models.PositiveSmallIntegerField()
    reps = models.PositiveSmallIntegerField()  # on each side
    hold_seconds = models.PositiveSmallIntegerField()
    rest_seconds = models.PositiveSmallIntegerField()
    # First one side, then the other. The default is in the database too: while an update is being
    # built, the version before it still writes here, and does not know this field.
    both_sides = models.BooleanField(default=False, db_default=False)

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["user", "workout"], name="one_row_per_workout"),
            models.CheckConstraint(
                condition=_between("reps", REPS)
                & _between("hold_seconds", HOLD_SECONDS)
                & _between("rest_seconds", REST_SECONDS),
                name="list_item_numbers_in_range",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.position}. {self.workout_id}"
