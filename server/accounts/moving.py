"""A guest signs in to an account: everything of the guest moves there, and the guest goes."""

from django.db import transaction

from accounts.models import User
from config.problems import Refused


@transaction.atomic
def move_guest(guest: User, account: User) -> None:
    locked = User.objects.select_for_update().filter(pk__in=[guest.pk, account.pk]).order_by("pk")
    people = {user.pk: user for user in locked}
    if account.pk not in people:
        raise Refused(401, "signed_out", "Sign in first.")
    if guest.pk not in people or not people[guest.pk].is_guest:
        return  # the same call arrived twice at once, and the other one was first
    guest, account = people[guest.pk], people[account.pk]

    guest.workouts.update(owner=account)
    guest.workout_sessions.update(user=account)

    rows = list(account.list_items.all())
    known = {row.workout_id for row in rows}
    moved = [row for row in guest.list_items.all() if row.workout_id not in known]
    end = max((row.position for row in rows), default=0)
    for position, row in enumerate(moved, start=end + 1):
        row.user, row.position = account, position
    guest.list_items.bulk_update(moved, ["user", "position"])

    guest_id, name = guest.guest_id, guest.first_name
    guest.delete()  # with the rows of its list that the account has too
    account.guest_id = guest_id
    account.first_name = account.first_name or name
    account.save(update_fields=["guest_id", "first_name", "updated_at"])
