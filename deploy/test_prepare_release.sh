#!/usr/bin/env bash
# Rehearse a deploy with a real build: deploy/test_prepare_release.sh folder
# The folder is the one that package.sh filled. Nothing outside a temporary folder changes.
set -euo pipefail

name=payload-monitor-ui
package=$(cd "$1" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
live=
trap '[ -z "$live" ] || kill "$live"; rm -rf "$work"' EXIT
port=18081

builds="$work/builds"
mkdir -p "$builds/latest/download" "$builds/download"
cp "$package"/* "$builds/latest/download/"
export BUILDS_URL="file://$builds" TRIAL_PORT=18082

# A release folder as Forge makes it: .env and storage are links to shared ones.
new_release() {
    release="$work/releases/$1"
    mkdir -p "$release/resources/views" "$release/public" "$work/storage"
    echo old >"$release/public/left_over.txt"
    ln -s "$work/.env" "$release/.env"
    ln -s "$work/storage" "$release/storage"
    cd "$release"
}

write_env() {
    cat >"$work/.env" <<END
APP_NAME="Payload Monitor"
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:$(head -c 32 /dev/zero | base64)
APP_URL=https://payload.example
SERVER_HOST=127.0.0.1
SERVER_PORT=$port
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&busy_timeout=5000
SESSION_DRIVER=database
CACHE_STORE=database
PAYLOAD_MONITOR_DEVICE_KEY=rehearsal-device-key
PAYLOAD_MONITOR_ADMIN_KEY=rehearsal-admin-key
END
}

get() {
    curl --fail --silent --header "Host: payload.example" --header "X-Forwarded-Proto: https" "http://127.0.0.1:$port$1"
}

broken() {
    echo "FAILED: $*" >&2
    exit 1
}

# It must stop, for the reason expected.
refuses() {
    local reason=$1
    shift
    if "$here/prepare_release.sh" "$@" >"$work/log" 2>&1; then
        broken "it should have refused: $reason"
    fi
    grep -q "NOT DEPLOYED: .*$reason" "$work/log" || { cat "$work/log"; broken "expected: $reason"; }
    echo "ok: refuses when $reason"
}

new_release good
refuses "there is no .env here"
write_env
"$here/prepare_release.sh"
[ ! -e public/left_over.txt ] || broken "old assets are left"
"./$name" >"$work/live.log" 2>&1 &
live=$!
for _ in $(seq 30); do get /up >/dev/null && break || sleep 0.5; done
page=$(get /readiness)
asset=$(grep -oE '/build/assets/[^"]+\.js' <<<"$page" | head -1)
get "$asset" >/dev/null || { cat "$work/live.log"; broken "no script at '$asset'"; }
echo "ok: a new release serves pages and their scripts"

new_release again
"$here/prepare_release.sh" >/dev/null
get /up >/dev/null || broken "the live version was disturbed"
echo "ok: a second release leaves the live one running"

new_release bad
refuses "could not download" 0123abc
mkdir "$builds/download/build-damaged" "$builds/download/build-broken"
cp "$package"/* "$builds/download/build-damaged/"
echo x >>"$builds/download/build-damaged/$name.tar.gz"
refuses "the download is damaged" damaged

mkdir "$work/broken"
tar -xzf "$package/$name.tar.gz" -C "$work/broken"
printf '#!/bin/sh\necho "wrong kind of computer"\nexit 1\n' >"$work/broken/$name"
tar -czf "$builds/download/build-broken/$name.tar.gz" -C "$work/broken" .
(cd "$builds/download/build-broken" && sha256sum "$name.tar.gz" >"$name.tar.gz.sha256")
refuses "the new version does not start" broken
grep -q "wrong kind of computer" "$work/log" || broken "it does not say why"

sed -i.old 's/^APP_DEBUG=.*/APP_DEBUG=true/' "$work/.env"
refuses "APP_DEBUG in .env must be false"
write_env
sed -i.old 's/^PAYLOAD_MONITOR_ADMIN_KEY=.*/PAYLOAD_MONITOR_ADMIN_KEY=/' "$work/.env"
refuses "the new version does not start"
get /up >/dev/null || broken "the live version was disturbed"
echo "ok: the live version ran all the time"
