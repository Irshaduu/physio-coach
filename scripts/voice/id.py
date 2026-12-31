"""The Indonesian voice: Google's translator, until there is a better one."""

from voice.google import speaks

speak = speaks("id", speed=1.2)  # 4 syllables a second, where the others have 5
