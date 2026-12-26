#!/usr/bin/env bash
# Prepares a cloud container for work on PhysioCoach. It starts in the folder that holds the
# checkout. A step whose files are not there is skipped, so older branches work too.
set -euo pipefail

if [ -d physio-coach ]; then
  cd physio-coach
  if [ -f pyproject.toml ]; then uv sync --locked; fi
  if [ -f web/package-lock.json ]; then npm ci --prefix web --no-audit --no-fund; fi
  if [ -f requirements.txt ]; then # the old app
    python3 -m venv venv
    venv/bin/pip install --quiet -r requirements.txt
  fi
fi
