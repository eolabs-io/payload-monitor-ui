# Deploying to Laravel Cloud

Laravel Cloud builds the app from `main`, updates the database and swaps in the new
version. GitHub first runs all tests, on SQLite and on MySQL, but Cloud does not wait for
them unless it is told to.

## Set it up once

**1. Database.** Attach a MySQL database to the environment. Cloud passes its address to
the app by itself. Do not set `DATABASE_URL` or `DB_CONNECTION`.

**2. Build commands**

    npm ci
    npm run build
    cargo build --release

**3. Deploy command**

    payload-monitor-ui migrate --force

**4. Environment variables.** The app does not start without the first two, which must
differ. Make each with `openssl rand -hex 32`:

    PAYLOAD_MONITOR_DEVICE_KEY=
    PAYLOAD_MONITOR_ADMIN_KEY=
    SESSION_DRIVER=database
    CACHE_STORE=database

Check that `APP_ENV` is `production`, `APP_DEBUG` is `false`, and `APP_URL` is the address
people open: the app answers to no other. Cloud makes the `APP_KEY`.

**5. Deploy**, then open `/up` on the site's address. It must answer.

**6. Your account.** There is no public sign-up. Run this as a command in the environment:

    payload-monitor-ui user:create

**7. The board.** Set its server address to `https://your-domain` and its key to the
device key from step 4.

## Good to know

- Data is in MySQL there, and in an SQLite file on your own computer. They do not share it.
- A board calls every few seconds, so the environment never gets to sleep, and is paid for
  all the time while a board is on.
- `Laravel Rust needs the [database-mysql] feature` means that the feature is missing from
  `Cargo.toml`. For Postgres it would be `database-postgres`; that is not tested.
