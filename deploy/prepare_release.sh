#!/usr/bin/env bash
# Turn a new release folder on the server into one that is ready to go live, without
# compiling anything: download a build made by GitHub, prove that it starts here, and
# update the database. The site's deploy script on Forge runs this; see docs/deploy.md.
#
#     deploy/prepare_release.sh [commit]     (default: the newest build)
#
# Run it from the release folder, which already has .env and storage. It touches nothing
# that is live except the database. If it fails, the live version must stay.
set -euo pipefail

name=payload-monitor-ui
builds=${BUILDS_URL:-https://github.com/eolabs-io/payload-monitor-ui/releases}
trial_port=${TRIAL_PORT:-18080}
commit=${1:-}
if [ -n "$commit" ]; then
    from="$builds/download/build-$commit"
else
    from="$builds/latest/download"
fi

fail() {
    echo "NOT DEPLOYED: $*" >&2
    exit 1
}

# What .env says, without the quotes.
setting() {
    sed -n "s/^$1=//p" .env | tail -1 | tr -d "\"'"
}

[ -f .env ] || fail "there is no .env here"
[ "$(setting APP_ENV)" = production ] || fail "APP_ENV in .env must be production"
[ "$(setting APP_DEBUG)" = false ] || fail "APP_DEBUG in .env must be false"

temporary=$(mktemp -d)
trial=
clean_up() {
    [ -z "$trial" ] || kill "$trial" 2>/dev/null || true
    rm -rf "$temporary"
}
trap clean_up EXIT

echo "Downloading the build ${commit:-that is newest}"
for file in "$name.tar.gz" "$name.tar.gz.sha256"; do
    curl --fail --silent --show-error --location --retry 5 --output "$temporary/$file" "$from/$file" ||
        fail "could not download $file"
done
(cd "$temporary" && sha256sum --check --quiet "$name.tar.gz.sha256") || fail "the download is damaged"

# The build has its own copy of these, which must match its program.
rm -rf public resources/views
tar -xzf "$temporary/$name.tar.gz"
mkdir -p storage/app storage/logs
echo "Unpacked commit $(cat COMMIT)"

# Start it next to the live version, which keeps its own port.
SERVER_HOST=127.0.0.1 SERVER_PORT=$trial_port "./$name" >"$temporary/trial.log" 2>&1 &
trial=$!
host=$(setting APP_URL | sed -E 's#^[a-z]+://##; s#[:/].*##')
for _ in $(seq 30); do
    kill -0 "$trial" 2>/dev/null || break
    if curl --fail --silent --output /dev/null --header "Host: $host" "http://127.0.0.1:$trial_port/up"; then
        started=yes
        break
    fi
    sleep 0.5
done
if [ -z "${started:-}" ]; then
    tail -20 "$temporary/trial.log" >&2
    fail "the new version does not start on this server"
fi
kill "$trial"
wait "$trial" || true
trial=

"./$name" migrate --force
echo "Ready to go live"
