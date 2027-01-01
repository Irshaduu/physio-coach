#!/usr/bin/env bash
# How the host builds PhysioCoach: the phone app as plain files, then the server's own files and
# the database. Run it only in a copy (scripts/check-vercel.sh does), never in the working folder.
set -euo pipefail

npm run build --prefix web
command -v uv >/dev/null || pip install -q uv
uv run --no-dev python server/manage.py collectstatic --noinput
uv run --no-dev python server/manage.py migrate --noinput
