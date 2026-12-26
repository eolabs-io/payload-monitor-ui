#!/bin/sh
# Send made-up readings to the app running on this computer: ./simulate.sh
# Builds the firmware's pretend board first, so that it always has the newest sensors.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app="${PAYLOAD_MONITOR_FIRMWARE:-$here/../nxp/payload-monitor}"
. "$app/scripts/sdk.sh"
. "$app/scripts/compiler.sh"
cjson="$MCUXSDK/middleware/cjson"
build="$here/target/simulator"
board="$build/simulated_board"
mkdir -p "$build"
cc -std=c99 -w -DCJSON_NESTING_LIMIT=8 -c "$cjson/cJSON.c" -o "$build/cJSON.o"
# $cxx is a command with its options, so it must be split.
find "$app/app/core" -name '*.cpp' -exec $cxx -I"$app/app" -I"$cjson" "$app/simulator/simulated_board.cpp" \
    "$build/cJSON.o" -o "$board" {} +

# Herd picks the port, so ask which one the app is listening on.
port=$(lsof -nP -a -c payload-monitor -iTCP -sTCP:LISTEN 2>/dev/null | sed -nE 's/.*:([0-9]+) \(LISTEN\)$/\1/p' | head -1)
if [ -z "$port" ]; then
    echo "The app is not running. Start it with Herd or 'laravel dev'." >&2
    exit 1
fi
PAYLOAD_MONITOR_DEVICE_KEY=$(grep '^PAYLOAD_MONITOR_DEVICE_KEY=' "$here/.env" | cut -d= -f2- | tr -d '"')
export PAYLOAD_MONITOR_DEVICE_KEY
exec python3 "$app/simulator/simulate.py" "$board" "http://127.0.0.1:$port"
