import uuid

import pytest
from django.test import Client

from accounts.models import User


@pytest.fixture
def user(db: None) -> User:
    return User.objects.create_user("asha", "a long password", first_name="Asha")


@pytest.fixture
def other(db: None) -> User:
    return User.objects.create_user("biju", "another password", first_name="Biju")


@pytest.fixture
def signed_in(user: User) -> Client:
    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def new_id() -> uuid.UUID:
    return uuid.uuid4()
