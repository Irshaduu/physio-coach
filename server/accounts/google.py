"""Checks that Google really signed what the phone got from Google's button."""

import jwt
from django.conf import settings

from config.problems import Refused

ISSUERS = ["https://accounts.google.com", "accounts.google.com"]

# Google's public keys. They are kept for a while and asked for again when a new one appears.
keys = jwt.PyJWKClient("https://www.googleapis.com/oauth2/v3/certs", lifespan=60 * 60, timeout=5)


def google_sub(credential: str) -> str:
    """Google's number for the account. The name, the email and the rest are not even read."""
    if not settings.GOOGLE_CLIENT_ID:
        raise Refused(400, "google_refused", "Signing in with Google is not switched on.")
    try:
        said = jwt.decode(
            credential,
            keys.get_signing_key_from_jwt(credential),
            algorithms=["RS256"],
            audience=settings.GOOGLE_CLIENT_ID,
            issuer=ISSUERS,
            leeway=30,  # clocks differ a little
            options={"require": ["exp", "iat", "aud", "iss", "sub"]},
        )
    except (jwt.PyJWTError, OSError, ValueError) as error:
        raise Refused(400, "google_refused", "Google did not confirm this sign-in.") from error
    return str(said["sub"])
