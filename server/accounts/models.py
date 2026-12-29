from typing import Any, ClassVar

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models import Q
from django.utils import timezone

from config.stamps import Stamped


class UserManager(BaseUserManager["User"]):
    def create_user(self, username: str, password: str | None = None, **fields: Any) -> User:
        """A user. Without a password nobody can sign in to it with one."""
        user = self.model(username=username, **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, username: str, password: str | None = None, **fields: Any) -> User:
        return self.create_user(username, password, is_staff=True, is_superuser=True, **fields)


class User(AbstractUser, Stamped):
    """Everyone, guests included.

    A guest is a normal user. `guest_id` is the id the phone made, the username is "guest-" plus
    that id, and the password is the secret the phone made. `guest_id` stays when the guest becomes
    a real account, and moves along when a guest signs in to one, so the server can still say
    "saved" to a phone that missed the first answer.
    """

    class Language(models.TextChoices):
        ENGLISH = "en", "English"
        MALAYALAM = "ml", "Malayalam"

    # Not kept: nothing needs them. created_at takes the place of date_joined.
    email = None  # type: ignore[assignment]
    last_name = None  # type: ignore[assignment]
    date_joined = None  # type: ignore[assignment]

    is_guest = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=False)
    guest_id = models.UUIDField(unique=True, null=True, blank=True)
    # Google's number for the account. Besides it only the first name is taken, if there is none.
    google_sub = models.CharField(max_length=64, unique=True, null=True, blank=True)
    language = models.CharField(max_length=2, choices=Language, default=Language.ENGLISH)
    daily_goal = models.PositiveSmallIntegerField(default=1)
    last_seen_at = models.DateTimeField(default=timezone.now, db_index=True)

    REQUIRED_FIELDS: ClassVar[list[str]] = []

    objects = UserManager()  # type: ignore[misc]

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(daily_goal__gte=1, daily_goal__lte=3), name="user_daily_goal_1_to_3"
            )
        ]


class Counter(models.Model):
    """How often something happened, for the limits. Only accounts/limits.py touches this table."""

    key = models.CharField(primary_key=True, max_length=200)
    count = models.PositiveIntegerField()
    ends_at = models.BigIntegerField(db_index=True)  # in seconds since 1970

    def __str__(self) -> str:
        return f"{self.key}: {self.count}"
