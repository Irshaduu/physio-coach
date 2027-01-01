import uuid

import pytest
from django.db import IntegrityError

from accounts.models import User

pytestmark = pytest.mark.django_db


def test_nothing_about_email_is_kept():
    columns = {field.name for field in User._meta.get_fields()}
    assert not columns & {"email", "last_name", "date_joined"}


def test_many_accounts_without_google_and_without_a_guest_id():
    User.objects.create_user("one")
    User.objects.create_user("two")
    assert User.objects.filter(google_sub=None, guest_id=None).count() == 2


def test_a_guest_id_belongs_to_one_account():
    guest = uuid.uuid4()
    User.objects.create_user("one", guest_id=guest)
    with pytest.raises(IntegrityError):
        User.objects.create_user("two", guest_id=guest)


def test_the_goal_is_one_to_three():
    with pytest.raises(IntegrityError):
        User.objects.create_user("one", daily_goal=4)


def test_an_admin_can_be_made():
    admin = User.objects.create_superuser("boss", "a long password")
    assert admin.is_staff
    assert admin.is_superuser
    assert admin.check_password("a long password")
