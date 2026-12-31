"""The Malayalam voice: "Sarah" of ElevenLabs, with their best model."""

from voice.elevenlabs import Voice

VOICE = Voice("ml", "eleven_v4", numbered=r"\d+\.$|^\S+ാമത്തേത്\.$")
speak = VOICE.speak
