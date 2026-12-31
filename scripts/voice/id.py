"""The Indonesian voice: "Sarah" of ElevenLabs, with the model that costs half."""

from voice.elevenlabs import Voice

VOICE = Voice("id", "eleven_v4_turbo", numbered=r"\d+\.$|^Yang (pertama|ke[a-z ]+)\.$")
speak = VOICE.speak
