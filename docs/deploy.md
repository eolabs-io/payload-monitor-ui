# Deploying to Laravel Cloud

Laravel Cloud builds the app from `main`, updates the database and swaps in the new
version. It does so on every push. GitHub runs all tests, on SQLite and on MySQL, at the same
time, but Cloud does not wait for them.

Laravel's own guide: <https://laravel.com/cloud/docs/deploy-guides/laravel-rust>.

## Set it up once

**1. Database.** Attach a MySQL database to the environment. Cloud passes its address to
the app by itself. Do not set `DATABASE_URL` or `DB_CONNECTION`.

**2. Build commands**, which Cloud normally fills in by itself:

    npm ci --audit false
    npm run build
    cargo build --release

**3. Deploy command**

    /var/www/bin/payload-monitor-ui migrate --force

**4. Environment variables.** The app does not start without the first two, which must
differ. Make each with `openssl rand -hex 32`:

    PAYLOAD_MONITOR_DEVICE_KEY=
    PAYLOAD_MONITOR_ADMIN_KEY=
    SESSION_DRIVER=database
    CACHE_STORE=database

Cloud sets `APP_ENV`, `APP_DEBUG`, `APP_URL` and `APP_KEY`; leave them out, along with
`SERVER_HOST` and `SERVER_PORT`. The app answers only to the address in `APP_URL`. Changed
variables count from the next deploy.

To count visitors with Google Analytics, also set `VITE_GA_MEASUREMENT_ID` to the measurement
ID of a GA4 web data stream (`G-…`). In that stream's enhanced measurement settings, keep "Page
changes based on browser history events" on, or only the first page of a visit counts. Without
the variable, nothing is loaded from Google.

**5. Deploy**, then open `/up` on the site's address. It must answer.

**6. Your account.** There is no public sign-up. In the environment's Commands tab, choose
"Open console" and run:

    /var/www/bin/payload-monitor-ui user:create

**7. The board.** Set its server address to `https://your-domain` and its key to the
device key from step 4.

## Good to know

- Data is in MySQL there, and in an SQLite file on your own computer. They do not share it.
- Open pages refresh as soon as a board sends something. With more than one copy (replica) of
  the app, a page may be at another copy than the board, and then waits up to 5 seconds.
- Movements reach only the pages opened at the copy of the app that the board happens to send to.
  For the Instruments page to follow a board smoothly, run one copy.
- While anyone has the Instruments page open and visible, the board sends about six small requests
  a second. They are not stored, but Cloud counts them as requests.
- A board calls every few seconds, so the environment never gets to sleep, and is paid for
  all the time while a board is on.
- `Laravel Rust needs the [database-mysql] feature` means that the feature is missing from
  `Cargo.toml`. For Postgres it would be `database-postgres`; that is not tested.
