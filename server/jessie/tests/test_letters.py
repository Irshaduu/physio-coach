import json

import pytest

from config.settings import TOP
from jessie.letters import has_malayalam, in_latin


@pytest.mark.parametrize(
    ("malayalam", "latin"),
    [
        ("കുഴപ്പമില്ല, പതുക്കെ മതി.", "kuzhappamilla, pathukke mathi."),
        ("ഞാൻ ഇവിടെയുണ്ട്", "njan ivideyundu"),
        ("ശരി, നാളെ കാണാം", "sheri, naale kaanam"),
        ("ഇന്ന് വിശ്രമിക്കൂ", "innu vishramikku"),
        ("മഴ പെയ്യുമ്പോൾ", "mazha peyyumbol"),
        ("മുട്ട് നെഞ്ചിൽ മുട്ടേണ്ട", "muttu nenchil muttenda"),
        ("എന്റെ കാല് വേദനിക്കുന്നു", "ente kaalu vedanikkunnu"),
        ("കഴിഞ്ഞ 7 ദിവസം", "kazhinja 7 divasam"),
        # English words, in their own letters or not
        ("phone-ൽ ഒരു alarm വെക്കൂ", "phone-il oru alarm vekku"),
        ("doctor-നോട് ചോദിക്കൂ", "doctor-nodu chodikku"),
        ("ഡോക്ടറോട് ചോദിക്കൂ, പ്ലാനിൽ ഉണ്ട്", "doctorodu chodikku, planil undu"),
        ("ആപ്പ്, സെറ്റ്", "app, set"),
        ("Gak apa-apa, 91%!", "Gak apa-apa, 91%!"),
    ],
)
def test_as_friends_type_it(malayalam: str, latin: str):
    assert in_latin(malayalam) == latin


def test_no_letter_is_left_over():
    """All the texts of the exercises, a few thousand words."""
    folder = TOP / "web" / "src" / "text" / "ml" / "library"
    for file in folder.glob("*.json"):
        text = json.dumps(json.loads(file.read_text(encoding="utf-8")), ensure_ascii=False)
        assert has_malayalam(text)
        assert in_latin(text).isascii(), file.name
