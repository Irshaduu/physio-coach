"""Keeps each clip until its text changes."""

from typing import Literal

from django.db import transaction
from django.http import Http404

from accounts.limits import count
from accounts.models import User
from accounts.people import lock
from voice.makers import speak
from voice.models import VoiceClip
from workouts.mine import my_workout
from workouts.models import Workout

CLIPS_PER_HOUR = 60


def workout_clip(user: User, workout: Workout, part: Literal["name", "description"]) -> bytes:
    text = workout.name if part == "name" else workout.description
    stored = workout.voice_clips.filter(part=part, text=text).first()
    if stored:
        return bytes(stored.audio)
    audio = _new_clip(user, text)
    with transaction.atomic():
        workout = my_workout(lock(user), workout.pk)  # it may have been deleted meanwhile
        VoiceClip.objects.update_or_create(
            workout=workout, part=part, defaults={"text": text, "audio": audio}
        )
    return audio


def person_clip(user: User) -> bytes:
    text = user.first_name
    stored = user.voice_clips.filter(part="person", text=text).first()
    if stored:
        return bytes(stored.audio)
    audio = _new_clip(user, text)
    with transaction.atomic():
        VoiceClip.objects.update_or_create(
            user=lock(user), part="person", defaults={"text": text, "audio": audio}
        )
    return audio


def _new_clip(user: User, text: str) -> bytes:
    if not text:
        raise Http404
    count("clip", user.pk, CLIPS_PER_HOUR)
    return speak(text)
