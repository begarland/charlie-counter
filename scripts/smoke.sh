#!/usr/bin/env bash
# Smoke test: log in and hit every page + API. Usage: scripts/smoke.sh <base-url> <name> <password>
set -u
B=${1:-http://localhost:3000}; NAME=$2; PASS=$3
J=$(mktemp); fail=0
check() { # label expected-code curl-args...
  local label=$1 want=$2; shift 2
  local got; got=$(curl -s -o /dev/null -w '%{http_code}' -b "$J" "$@")
  if [ "$got" = "$want" ]; then echo "ok   $label"; else echo "FAIL $label (got $got, want $want)"; fail=1; fi
}
curl -s -c "$J" -H 'content-type: application/json' -d "{\"name\":\"$NAME\",\"password\":\"$PASS\"}" "$B/api/login" | grep -q '"ok":true' \
  && echo "ok   login" || { echo "FAIL login"; exit 1; }
for p in / /trends /stickers /login; do check "page $p" 200 "$B$p"; done
check "api today" 200 "$B/api/today?tz=America/Denver"
for d in 7 30 90; do check "api trends $d" 200 "$B/api/trends?days=$d&tz=America/Denver"; done
check "api stickers" 200 "$B/api/stickers"
check "api events rejects bad kind" 400 -H 'content-type: application/json' -d '{"kind":"nope"}' "$B/api/events"
check "api events rejects future time" 400 -H 'content-type: application/json' -d '{"kind":"potty","at":"2099-01-01T00:00:00Z"}' "$B/api/events"
rm -f "$J"; exit $fail
