#!/usr/bin/env bash
# For the cloud computer, which has only Chromium: gets WebKit, the iPhone's engine, out of
# Playwright's own image, in the version of the tests. Then, in web/, after npm run build:
#   E2E_WEBKIT=~/.cache/webkit/pw_run.sh npm run e2e -- --project=iphone
set -euo pipefail
cd "$(dirname "$0")/../web"

image=https://mcr.microsoft.com/v2/playwright
to=~/.cache/webkit
version=$(node -p "require('@playwright/test/package.json').version")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

get() {
  curl -fsSL --retry 3 -H 'Accept: application/vnd.oci.image.index.v1+json' \
    -H 'Accept: application/vnd.oci.image.manifest.v1+json' "$image/$1"
}
pick() { python3 -c "import json, sys; it = json.load(sys.stdin); print($1)"; }

get "manifests/v$version-noble" >"$work/all"
one=$(pick '[m["digest"] for m in it["manifests"] if m["platform"]["architecture"] == "amd64"][0]' <"$work/all")
get "manifests/$one" >"$work/manifest"
get "blobs/$(pick 'it["config"]["digest"]' <"$work/manifest")" >"$work/config"
# The history says which layer came from which command.
place=$(pick '[h.get("created_by", "") for h in it["history"] if not h.get("empty_layer")].index(
  next(h["created_by"] for h in it["history"] if "install webkit" in h.get("created_by", "")))' <"$work/config")
layer=$(pick "it['layers'][$place]['digest']" <"$work/manifest")

get "blobs/$layer" >"$work/webkit.tgz"
echo "${layer#sha256:}  $work/webkit.tgz" | sha256sum --check --quiet
rm -rf "$to" && mkdir -p "$to"
tar -xzf "$work/webkit.tgz" -C "$to" --strip-components=2 --wildcards 'ms-playwright/webkit-*'
npx playwright install-deps webkit >"$work/log" 2>&1 || { tail -20 "$work/log" >&2; exit 1; }
echo "WebKit for Playwright $version is in $to"
