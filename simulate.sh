#!/bin/sh
# Send made-up readings to the app running on this computer: ./simulate.sh
# Builds the firmware's pretend board first, so that it always has the newest sensors.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app="${STARFALL_FIRMWARE:-$here/../nxp/starfall}"
. "$app/sdk.sh"
cjson="$MCUXSDK/middleware/cjson"
board="$here/target/simulated_board"
mkdir -p "$here/target"
cc -std=c99 -w -DCJSON_NESTING_LIMIT=8 -I"$app/src" -I"$cjson" "$app"/src/control.c "$app"/src/format.c \
    "$app"/src/ntp.c "$app"/src/sample_queue.c "$app"/src/upload.c "$cjson/cJSON.c" \
    "$app/server/simulated_board.c" -o "$board"

# Herd picks the port, so ask which one the app is listening on.
port=$(lsof -nP -a -c starfall-ui -iTCP -sTCP:LISTEN 2>/dev/null | sed -nE 's/.*:([0-9]+) \(LISTEN\)$/\1/p' | head -1)
if [ -z "$port" ]; then
    echo "The app is not running. Start it with Herd or 'laravel dev'." >&2
    exit 1
fi
STARFALL_DEVICE_KEY=$(grep '^STARFALL_DEVICE_KEY=' "$here/.env" | cut -d= -f2- | tr -d '"')
export STARFALL_DEVICE_KEY
exec python3 "$app/server/simulate.py" "$board" "http://127.0.0.1:$port"
