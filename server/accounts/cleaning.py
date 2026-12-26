"""Old things go when a new guest is made. Nothing runs on a timer: that would wake the database."""

import time
from datetime import timedelta

from django.contrib.sessions.models import Session
from django.db import models, transaction
from django.db.models import Q
from django.utils import timezone

from accounts.models import Counter, User

GUEST_DAYS = 365  # without a visit
DEMO_DAYS = 1
AT_ONCE = 20  # of each kind, so that nobody waits for it


def clean_up() -> None:
    now = timezone.now()
    _delete_some(
        User.objects.filter(
            Q(is_guest=True, last_seen_at__lt=now - timedelta(days=GUEST_DAYS))
            | Q(is_demo=True, created_at__lt=now - timedelta(days=DEMO_DAYS))
        )
    )
    _delete_some(Session.objects.filter(expire_date__lt=now))
    _delete_some(Counter.objects.filter(ends_at__lt=int(time.time())))


def _delete_some(old: models.QuerySet[models.Model]) -> None:
    with transaction.atomic():
        # Rows that another request is using or deleting right now are left alone.
        rows = old.select_for_update(skip_locked=True).values_list("pk", flat=True)[:AT_ONCE]
        old.model._default_manager.filter(pk__in=list(rows)).delete()
