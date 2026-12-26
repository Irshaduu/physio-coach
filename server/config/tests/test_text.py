import pytest

from config.text import _tidy


@pytest.mark.parametrize(
    ("typed", "kept"),
    [
        (" Wrist curl\n", "Wrist curl"),
        ("Slowly.\nTwice.", "Slowly.\nTwice."),
        ("as\x00h\x7fa", "asha"),
        ("Asha \ud83d", "Asha"),  # the phone's `slice` cut an emoji in two
        ("കൈ\u200cമുട്ട് \N{FLEXED BICEPS}", "കൈ\u200cമുട്ട് \N{FLEXED BICEPS}"),
        ("e\u0301", "\u00e9"),
        (7, 7),
    ],
)
def test_what_is_kept_of_a_text(typed: object, kept: object):
    assert _tidy(typed) == kept
