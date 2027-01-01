#!/usr/bin/env python
"""Django's command line. On a developer's machine it switches local mode on by itself."""

import os
import sys


def main() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    # Never on the host: Vercel sets VERCEL, and there missing settings must stop the build.
    if "VERCEL" not in os.environ:
        os.environ.setdefault("LOCAL_DEVELOPMENT", "1")

    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
