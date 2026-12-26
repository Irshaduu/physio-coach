#!/usr/bin/env bash
# Builds a copy of the last commit with Vercel's own tool, without an account and without putting
# anything online. Fails if the server's source code would be published.
#
# In a copy, because that tool leaves compiled Python files behind that no longer notice changes.
set -euo pipefail
cd "$(dirname "$0")/.."

copy=$(mktemp -d)
trap 'rm -rf "$copy"' EXIT
git archive HEAD | tar -x -C "$copy"
mkdir "$copy/.vercel"
echo '{"projectId":"prj_local","orgId":"team_local","settings":{"framework":null}}' > "$copy/.vercel/project.json"

cd "$copy"
VERCEL_TELEMETRY_DISABLED=1 CI=1 SECRET_KEY=only-for-this-build ALLOWED_HOSTS=localhost \
  DATABASE_URL="${DATABASE_URL:?Run it as: scripts/with-postgres.sh scripts/check-vercel.sh}" \
  npx -y vercel@69.10.0 build --yes --token local

published=.vercel/output/static
if find "$published" -name '*.py' | grep .; then
  echo "The server's source code would be on the internet." >&2
  exit 1
fi
for file in index.html sw.js static/admin/css/base.css library/quad-sets.webp; do
  test -f "$published/$file" || { echo "Missing in the published folder: $file" >&2; exit 1; }
done
size=$(python3 - <<'PYTHON'
import json, os
with open(".vercel/output/functions/api/index.func/.vc-config.json") as file:
    files = json.load(file)["filePathMap"].values()
print(round(sum(os.path.getsize(path) for path in files) / 1e6))
PYTHON
)
echo "Good: $(find "$published" -type f | wc -l) files published, none of them Python. Server part $size MB of 250."
