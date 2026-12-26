#!/usr/bin/env bash
# After a change to the server's addresses or their types: writes server/openapi.json, and from it
# the phone app's types in web/src/api/schema.d.ts.
set -euo pipefail
cd "$(dirname "$0")/.."

uv run server/manage.py export_openapi_schema --indent 1 --output server/openapi.json
npm run --silent api:types --prefix web
