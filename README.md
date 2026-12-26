# payload-monitor-ui

The server for payload monitor boards (`../nxp/payload-monitor`), and the page where people
read what they measure. Built with [Laravel for Rust](https://laravel.com/rust/docs)
(beta), Inertia, React and SQLite.

- **Boards** send readings to `/v1/samples` and collect commands. The contract is
  `docs/api.md` in the firmware; this replaces its test server,
  `server/payload_monitor_server.py`, on the same port with the same messages.
- **People** need no account to look; only sending a command needs a login. They
  first see the overview at `/`: where the device rides, its
  parts and their latest values. `/instruments` shows the latest values as dials, with
  what works and what does not. `/readings` has charts and a table for four time
  ranges. `/commands` sends a board commands and lists the latest ones. These four
  refresh every 5 seconds. `/design` explains how the device is made, starting from
  the firmware's `docs/TAGS.md` and `docs/legend.svg`; update it when they change.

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
| `PAYLOAD_MONITOR_DEVICE_KEY` | the boards | send readings, collect commands |
| `PAYLOAD_MONITOR_ADMIN_KEY` | scripts | read readings, send commands |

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

## Layout

- `src/messages.rs`: checks every message; nothing else trusts raw input
- `src/actions/uploads.rs`: saves an upload and picks the commands to send back
- `src/http/handlers/v1/`: the boards' API; the other handlers are the pages
- `resources/js/lib/`: chart arithmetic and the list of instruments
- `tests/api/`: the contract, ported from the firmware's `test_server.py`
- `tests/web/`: what people can do

## Good to know

- Nothing is ever deleted. One board sampling every second adds about 86,000
  readings a day.
- A board is offline once it has missed three calls, and at least 30 seconds.
- Charts show at most about 300 readings: the last one in each equal part of the
  period, not an average. Short peaks can be missing from longer periods.
- The dials on `/instruments` run over what each sensor can measure. They are not limits
  for the payload; there are none yet.
- The light spectrum's dashed line is each band's highest value among those 300 or so
  readings of the last 24 hours. The sensor sees some bands better than others and nothing
  corrects for that, so the shape is not the true colour balance.
- A reading with an unknown name gets a chart of its own, so new firmware
  works before this app knows the instrument.

## Check

    cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
    npm run check && npm test && npm run build

The unclebob `mutator` reports every Rust mutant here as killed, because its workers
fail even without a mutation. Mutate a copy that includes `storage/` and `.env`
instead, and check that the copy passes first.
