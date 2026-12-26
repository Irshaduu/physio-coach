"""The admin for accounts, mainly for setting a new password for somebody who forgot theirs."""

from typing import Any

from django.contrib import admin
from django.contrib.admin.forms import AdminAuthenticationForm
from django.contrib.admin.models import LogEntry
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.signals import user_logged_in
from django.core.exceptions import ValidationError
from django.db.models import QuerySet
from django.db.models.signals import post_delete
from django.dispatch import receiver
from django.http import HttpRequest

from accounts.models import User
from accounts.sign_in import check_password
from config.problems import Refused

ADMIN_SECONDS = 8 * 60 * 60


class AdminSignIn(AdminAuthenticationForm):
    """Signing in to the admin has the same limits as signing in to the app."""

    def clean(self) -> dict[str, Any]:
        username, password = (self.cleaned_data.get(name) for name in ("username", "password"))
        if self.request and username and password:
            try:
                self.user_cache = check_password(self.request, username, password)
            except Refused as refused:
                raise ValidationError(refused.problem.detail) from refused
            self.confirm_login_allowed(self.user_cache)
        return self.cleaned_data


admin.site.login_form = AdminSignIn


@receiver(user_logged_in)
def short_for_the_admin(request: HttpRequest, user: User, **_: Any) -> None:
    """Whoever can set passwords is not signed in for a year like everybody else."""
    if user.is_staff:
        request.session.set_expiry(ADMIN_SECONDS)


@receiver(post_delete, sender=User)
def forget_in_the_diary(instance: User, **_: Any) -> None:
    """The admin writes down what was changed, with usernames. A deleted person is in no list."""
    about_people = LogEntry.objects.filter(content_type__model="user")
    about_people.filter(object_id=str(instance.pk)).delete()


@admin.register(User)
class AccountAdmin(UserAdmin):  # type: ignore[type-arg]
    fieldsets = [
        (None, {"fields": ["username", "password"]}),
        ("Person", {"fields": ["first_name", "language", "daily_goal", "last_seen_at"]}),
        ("Admin", {"fields": ["is_staff", "is_superuser"]}),
    ]
    readonly_fields = ["last_seen_at"]
    list_display = ["username", "last_seen_at", "is_staff"]
    list_filter = ["is_staff"]
    search_fields = ["username"]
    ordering = ["username"]

    def get_deleted_objects(self, objs: Any, request: HttpRequest) -> Any:
        """Only how much goes along. What it is called is private."""
        _, counts, no_permission, protected = super().get_deleted_objects(objs, request)
        return [str(user) for user in objs], counts, no_permission, protected

    def get_queryset(self, request: HttpRequest) -> QuerySet[User]:
        """Guests and demos have no password that somebody could forget."""
        return super().get_queryset(request).filter(is_guest=False, is_demo=False)
