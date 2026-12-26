#!/usr/bin/env bash
# Pack what a server needs to run the app: deploy/package.sh commit folder
# Build it first, with "cargo build --release" and "npm run build".
set -euo pipefail

name=payload-monitor-ui
commit=$1
out=$2
program=${PROGRAM:-target/release/$name}
[ -f public/build/manifest.json ] || { echo "Run 'npm run build' first" >&2; exit 1; }

contents=$(mktemp -d)
trap 'rm -rf "$contents"' EXIT
mkdir -p "$contents/resources" "$out"
cp "$program" "$contents/$name"
cp -R public "$contents/public"
rm -f "$contents/public/hot" # it points to a developer's own computer
cp -R resources/views "$contents/resources/views"
echo "$commit" >"$contents/COMMIT"

tar -czf "$out/$name.tar.gz" -C "$contents" .
(cd "$out" && sha256sum "$name.tar.gz" >"$name.tar.gz.sha256")
