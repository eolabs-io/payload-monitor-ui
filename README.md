# payload-monitor-ui

The server for payload monitor boards (`../nxp/payload-monitor`), and the page where people
read what they measure. Built with [Laravel for Rust](https://laravel.com/rust/docs)
(beta), Inertia, React and SQLite.

- **Boards** send readings to `/v1/samples` and collect commands. The contract is
  `docs/api.md` in the firmware.
- **People** need no account to look; only sending a command needs a login. They
  first see the overview at `/`: where the device rides, its
  parts and their latest values. `/instruments` shows the latest values as dials, with
  what works and what does not. `/readiness` says GO or NO-GO, with the limits behind it
  and a log of events. `/readings` has charts and a table for four time
  ranges. `/commands` sends a board commands and lists the latest ones. These five
  refresh as soon as a board sends something, and every 5 seconds anyway. `/design` explains how the device is made, starting from
  the firmware's `docs/TAGS.md` and `docs/legend.svg`; update it when they change.
  `/demonstration` is for recordings of the real board doing what we say it does.

## Set up

Needs Rust 1.101 (`rust-toolchain.toml`), Node.js 22 or later and the
[Laravel CLI](https://laravel.com/rust/docs/installation). On an Apple silicon Mac,
`rustup` itself must be the arm64 build, or linking fails with "unable to load
libxcrun".

[Herd](https://herd.laravel.com) can run the app instead of `laravel dev`, at
`https://payload-monitor-ui.test`. It picks its own port, so boards and the simulator must
then use that address, not port 8080.

    npm install
    cp .env.example .env            # only if there is no .env yet
    laravel key:generate            # only for a new .env
    laravel migrate
    laravel user:create             # there is no public sign-up
    laravel dev                     # http://localhost:8080

`.env` needs two different keys, each made with `openssl rand -hex 32`:

| Variable | Held by | May |
|---|---|---|
| `PAYLOAD_MONITOR_DEVICE_KEY` | the boards | send readings, collect commands, download firmware |
| `PAYLOAD_MONITOR_ADMIN_KEY` | scripts | read readings, send commands, release firmware |

The server refuses to start without them.

## Try it without a board

With the app running, in Herd or by `laravel dev`:

    ./simulate.sh

It builds the pretend board from the firmware in `../nxp/payload-monitor`, then sends
made-up readings as device `SF1` until you press Ctrl+C.

## A real board

The server answers only this computer until `SERVER_HOST=0.0.0.0` is set. From then
on, anyone who can reach it can see every reading and command. It speaks
plain HTTP: before it goes on the internet, put HTTPS in front of it, or anyone on
the way can read the keys. Set `APP_ENV=production` and `APP_DEBUG=false` there.

## Updating the firmware

1. In the firmware, raise `config/version.txt` and run `./build.sh flash_release`.
2. Release it, with the admin key of the server it is for:

       curl --fail-with-body -H "Authorization: Bearer $PAYLOAD_MONITOR_ADMIN_KEY" \
           -H "Content-Type: application/octet-stream" \
           --data-binary @build/update.bin https://your-domain/v1/firmware

3. On `/commands`, choose a board and the version. Releasing alone updates nothing.

The list there says "Updating" until the board has kept the new firmware, then "Installed",
or "Failed" with the reason. Try a version on one board before the others. A failed update is
never repeated by itself; send it again if you want another try.

A version always means the same file, so a changed build needs a higher version. Boards only
go up. **The file contains the Wi-Fi password and the device key.** It is kept in the
database, so backups of that contain them too. Only the device key can download it. The boards
check its signature, so this server cannot make them run anything else.

None of this has run on a real board yet, only on the simulated one.

## Deploying

The app runs on Laravel Cloud, which builds it and gives it a MySQL database.
[docs/deploy.md](docs/deploy.md) has the steps. Here it uses SQLite, so the tests on GitHub
run on both.

## Go or no-go

A board is GO only if it calls on time, its latest reading is recent, it reports no
problems, and every value in `src/readiness.rs` is within its limits. What is not known
counts against it. The limits are examples, since there is no real payload yet:

| Value | Limits | Why |
|---|---|---|
| Board temperature | 0 to 60 °C | a cautious range for electronics |
| Air temperature | 10 to 35 °C | a room, with room to spare |
| Air pressure | 0.95 to 1.05 bar | near sea level; higher up it needs changing |
| Humidity | at most 60 %RH | drier than what lets metal corrode quickly |
| Acceleration | 9.5 to 10.1 m/s² | gravity alone, so the board is at rest |
| Rotation | at most 1 deg/s | at rest, with the sensor's own error |
| Chip voltage | 3.1 to 3.5 V | 3.3 V, give or take 0.2 V |
| Chip temperature | at most 85 °C | a cautious choice |
| Free memory, free stack | at least 20,000 and 256 bytes | a margin before the software fails |

The log records each time a value leaves its limits, goes missing or comes back, and each
restart with its cause. It is written as uploads arrive, so it does not record silence,
and a value that wavers around a limit fills it quickly. The simulator is always NO-GO,
because its magnetic sensor is "unplugged".

## Layout

- `src/messages.rs`: checks every message; nothing else trusts raw input
- `src/readiness.rs`: the limits, and whether a board is GO
- `src/actions/events.rs`: the event log
- `src/updates.rs`: tells open pages that a board has news, through `/updates`
- `src/firmware.rs`: firmware versions, and how an update went
- `src/actions/firmware.rs`: keeps releases, and says which board may have which
- `src/actions/uploads.rs`: saves an upload and picks the commands to send back
- `src/http/handlers/v1/`: the boards' API; the other handlers are the pages
- `resources/js/lib/`: chart arithmetic, the list of instruments and the story of the 3D tour
- `resources/js/tour/`: the 3D models of the boards for the tour on `/design`
- `scripts/draw-device.mjs`: draws those models as the picture in the capsule. Run
  `npm run draw:device` when the models change; it needs Chrome
- `tests/api/`: the contract with the boards
- `tests/web/`: what people can do
- `docs/boards/`: a simple drawing of each of the device's boards, at life size when printed at 100%

## Good to know

- Nothing is ever deleted. One board sampling every second adds about 86,000
  readings a day.
- A board is offline once it has missed three calls, and at least 30 seconds, or 12 minutes
  while it updates its firmware.
- Charts show at most about 300 readings: the last one in each equal part of the
  period, not an average. Short peaks can be missing from longer periods.
- The capsule on `/instruments` tilts as the device does, by gravity on its accelerometer
  (`VT-105`). It cannot show which way the device faces, nor any tilt in free fall. Which way
  the sensor's axes point on the device is assumed: check `upOf` in `resources/js/lib/tilt.ts`
  on the real board.
- The dials on `/instruments` run over what each sensor can measure. They are not limits
  for the payload; there are none yet.
- The light spectrum's dashed line is each band's highest value among those 300 or so
  readings of the last 24 hours. The sensor sees some bands better than others and nothing
  corrects for that, so the shape is not the true colour balance.
- A reading with an unknown name gets a chart of its own, so new firmware
  works before this app knows the instrument.

## Record a demonstration

`resources/js/lib/demonstrations.ts` lists what we demonstrate. It needs the real board; practise
with `./simulate.sh`, but do not publish that. OBS on a Mac records the browser and an iPhone
into one video, so they cannot drift apart. Set it up once:

1. Settings, Video: both resolutions 1920x1080, 30 FPS.
2. Settings, Output: record as MP4 with an H.264 encoder.
3. Add a "macOS Screen Capture" source of the browser's window, and let it fill the picture.
4. Add a "Video Capture Device" source, the iPhone's camera. Make it a quarter of the width and
   put it in the top right corner, clear of the player's controls.
5. Mute all sound.

For each recording:

1. Put the iPhone on a stand above the board, in landscape. A cable is steadier than wireless.
2. Make the browser's window 16:9 and zoom in, with nothing important in its top right corner.
3. For Motion, first set the board to send every second on `/commands`; the default is 10. Turn
   it slowly, and pause between axes.
4. Upload the file to public object storage, not to this repository: Safari only plays videos
   from a server that can send a part of a file, and Laravel Cloud's cache does not always do that.
5. Fill in `recording` with its address, the date and the firmware version.

Two separate recordings can be joined instead:

    ffmpeg -i screen.mov -i camera.mov -filter_complex \
      "[0]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:-1:-1[s];[1]scale=480:-2[c];[s][c]overlay=W-w-32:32:shortest=1" \
      -an -c:v libx264 -crf 23 -pix_fmt yuv420p -movflags +faststart motion.mp4

If the camera started 1.5 seconds before the screen, put `-ss 1.5` in front of `-i camera.mov`.

## Check

    cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
    npm run check && npm test && npm run build

The unclebob `mutator` reports every Rust mutant here as killed, because its workers
fail even without a mutation. Mutate a copy that includes `storage/` and `.env`
instead, and check that the copy passes first.
