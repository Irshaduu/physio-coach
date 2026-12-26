import pytest
from django.http import HttpRequest

from accounts.limits import address, count, uncount
from accounts.models import Counter
from config.problems import Refused
from conftest import at_once


def came_by(**meta: str) -> HttpRequest:
    request = HttpRequest()
    request.META = meta
    return request


def test_only_the_address_from_the_hosts_proxy_counts():
    request = came_by(HTTP_X_FORWARDED_FOR="made up, 192.0.2.7", REMOTE_ADDR="10.0.0.1")
    assert address(request) == "192.0.2.7"
    assert address(came_by(REMOTE_ADDR="10.0.0.1")) == "10.0.0.1"


@pytest.mark.django_db
def test_counting():
    for _ in range(3):
        count("tries", "asha", 3)
    with pytest.raises(Refused):
        count("tries", "asha", 3)
    count("tries", "biju", 3)
    uncount("tries", "asha")
    uncount("tries", "asha")
    count("tries", "asha", 3)
    Counter.objects.update(ends_at=0)
    count("tries", "asha", 1)


@pytest.mark.django_db(transaction=True)
def test_none_is_missed_when_all_come_at_once():
    at_once(*[lambda: count("tries", "asha", 100)] * 8)
    assert Counter.objects.get().count == 8
