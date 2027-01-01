#!/usr/bin/env bash
# Runs a command against a throwaway PostgreSQL, and removes it afterwards:
#
#   scripts/with-postgres.sh uv run pytest -n auto
#
# It listens on a socket in its own folder, so several can run at the same time.
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "Usage: scripts/with-postgres.sh <command>" >&2
  exit 2
fi

bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
if [ -z "$bin" ]; then
  initdb=$(command -v initdb || true)
  bin=${initdb%/initdb}
fi
if [ ! -x "$bin/initdb" ]; then
  echo "PostgreSQL is not installed. On Ubuntu: apt-get install -y postgresql" >&2
  exit 1
fi

dir=$(mktemp -d /var/tmp/physiocoach-pg.XXXXXX)
as_postgres() { "$@"; }
if [ "$(id -u)" -eq 0 ]; then # PostgreSQL refuses to run as root
  chown postgres "$dir"
  as_postgres() { (cd "$dir" && setpriv --reuid=postgres --regid=postgres --init-groups "$@"); }
fi

stop() {
  as_postgres "$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$dir"
}
trap stop EXIT

as_postgres "$bin/initdb" -D "$dir/data" -A trust -U postgres --no-sync -E UTF8 --locale=C.UTF-8 >/dev/null
# Safe settings are switched off: this database lives for one command.
as_postgres "$bin/pg_ctl" -D "$dir/data" -l "$dir/log" -w -t 30 \
  -o "-k $dir -c listen_addresses='' -c fsync=off -c synchronous_commit=off -c full_page_writes=off" \
  start >/dev/null || { cat "$dir/log" >&2; exit 1; }

DATABASE_URL="postgresql://postgres@/postgres?host=$dir" "$@"
