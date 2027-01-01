"""Malayalam in Latin letters, as friends type it to each other.

Many people in Kerala write like that. The AI writes Malayalam far better in its own letters, so it
always does, and here the letters are changed for those who type in Latin ones.
"""

import re

# ruff: noqa: RUF001  Some of these letters look like others, and are meant.


def _table(pairs: str) -> dict[str, str]:
    """A letter, what is typed for it, the next letter, and so on."""
    words = pairs.split()
    return dict(zip(words[::2], words[1::2], strict=True))


VIRAMA, ANUSVARA = "\u0d4d", "\u0d02"
# Two that belong together sound different from each of them alone.
TOGETHER = _table(
    "ക്ക kk ങ്ക nk ങ്ങ ng ച്ച ch ഞ്ച nch ഞ്ഞ nj ട്ട tt ണ്ട nd ത്ത th ന്റ nt ൻറ nt റ്റ tt മ്പ mb ശ്ശ sh"
)
ALONE = _table(
    "ക k ഖ kh ഗ g ഘ gh ങ ng ച ch ഛ ch ജ j ഝ jh ഞ nj ട t ഠ d ഡ d ഢ d ണ n ത th ഥ th ദ d ധ dh ന n "
    "പ p ഫ f ബ b ഭ bh മ m യ y ര r റ r ല l ള l ഴ zh വ v ശ sh ഷ sh സ s ഹ h"
)
# Without a vowel after them: the small letters for the end, and the digits.
ENDS = _table("ൻ n ൺ n ർ r ൽ l ൾ l ൿ k ൦ 0 ൧ 1 ൨ 2 ൩ 3 ൪ 4 ൫ 5 ൬ 6 ൭ 7 ൮ 8 ൯ 9")
VOWELS = _table("അ a ആ aa ഇ i ഈ ee ഉ u ഊ oo ഋ ri എ e ഏ e ഐ ai ഒ o ഓ o ഔ au")
SIGNS = _table(
    "\u0d3e aa \u0d3f i \u0d40 ee \u0d41 u \u0d42 oo \u0d43 ri \u0d46 e \u0d47 e \u0d48 ai"
)
SIGNS |= _table("\u0d4a o \u0d4b o \u0d4c au \u0d57 au")
# Beginnings of words that everybody writes otherwise, most of them English.
USUAL = _table(
    "ഞാൻ njan ശരി sheri ആപ്പ app ഡോക്ടർ doctor ഡോക്ടറ doctor ഫിസിയോ physio ഫോൺ phone ഫോണ phon "
    "പ്ലാൻ plan പ്ലാന plan സെറ്റ set സെഷൻ session സെഷന session സ്ക്രീൻ screen സ്ക്രീന screen "
    "സ്ട്രെച്ച stretch"
)

MALAYALAM = "\u0d00-\u0d7f\u200c\u200d"
_WORD = re.compile(f"[{MALAYALAM}]+")
_PARTS = re.compile(
    "|".join([*TOGETHER, f"[{''.join(ALONE)}]", f"[{''.join(ENDS)}]", f"[{''.join(VOWELS)}]", "."])
)


def has_malayalam(text: str) -> bool:
    return bool(_WORD.search(text))


def in_latin(text: str) -> str:
    """Such as "cheyyam" for "ചെയ്യാം". Words in other letters stay as they are."""
    return _WORD.sub(lambda word: _word(word[0]), text)


def _word(word: str) -> str:
    word = re.sub("[\u200c\u200d]", "", word)
    for usual, latin in USUAL.items():
        if word.startswith(usual):
            return latin + _word(word.removeprefix(usual).removeprefix(VIRAMA))
    if word == "ൽ":
        return "il"  # after an English word: "phone-il"
    said = ""
    parts = _PARTS.findall(word)
    for index, part in enumerate(parts):
        after = parts[index + 1] if index + 1 < len(parts) else ""
        if part in VOWELS:
            said += VOWELS[part]
        elif part in SIGNS:
            said += _short(SIGNS[part], said, after)
        elif part in ENDS:
            said += ENDS[part]
        elif part == ANUSVARA:
            said += "m"
        elif part == VIRAMA:
            said += "" if after else "u"  # the half vowel at the end: "aanu"
        elif part in TOGETHER or part in ALONE:
            sound = TOGETHER.get(part) or ALONE[part]
            if part == "ട" and re.search("[aeiou]$", said):
                sound = "d"  # "ivide"
            said += sound + ("" if after in SIGNS or after == VIRAMA else "a")
    return said


def _short(vowel: str, said: str, after: str) -> str:
    """Only the first long vowel of a word is typed long: "saaramilla", but "cheyyam"."""
    if vowel == "aa" and re.search("[aeiou]", said):
        return "a"
    return "u" if vowel == "oo" and not after else vowel
