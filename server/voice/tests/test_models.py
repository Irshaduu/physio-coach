import uuid

import pytest
from django.db import IntegrityError

from accounts.models import User
from voice.models import VoiceClip
from workouts.models import Workout

pytestmark = pytest.mark.django_db


@pytest.fixture
def workout(user: User) -> Workout:
    return Workout.objects.create(id=uuid.uuid4(), owner=user, name="Wrist curl")


def test_a_clip_belongs_to_a_workout_or_a_person(user: User, workout: Workout):
    VoiceClip.objects.create(workout=workout, part="name", text="Wrist curl", audio=b"x")
    VoiceClip.objects.create(user=user, part="person", text="Asha", audio=b"x")
    assert VoiceClip.objects.count() == 2


def test_not_both_at_once(user: User, workout: Workout):
    with pytest.raises(IntegrityError):
        VoiceClip.objects.create(user=user, workout=workout, part="name", text="x", audio=b"x")


def test_one_clip_for_each_part(workout: Workout):
    VoiceClip.objects.create(workout=workout, part="name", text="old", audio=b"x")
    with pytest.raises(IntegrityError):
        VoiceClip.objects.create(workout=workout, part="name", text="new", audio=b"x")


def test_clips_go_with_the_workout(workout: Workout):
    VoiceClip.objects.create(workout=workout, part="name", text="Wrist curl", audio=b"x")
    workout.delete()
    assert not VoiceClip.objects.exists()
