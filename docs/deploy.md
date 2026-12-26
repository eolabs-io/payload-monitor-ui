# Deploying to Laravel Forge

The server never compiles anything. For each push to `main`, GitHub:

1. runs the tests, builds the program and the assets, and rehearses a deploy with them;
2. publishes them as a release named `build-<commit>`;
3. asks Forge to deploy that commit, if the secret `FORGE_DEPLOY_HOOK` is set.

Forge then runs `deploy/prepare_release.sh` in a new release folder. It downloads the
build, checks that it arrived whole, starts it on a spare port, and updates the database.
If any of that fails, the old version keeps running.

Forge's documentation does not mention Rust. This uses its general parts: a site, a
background process and an edited Nginx configuration. Names on its screens may differ a little.

## Set it up once

**1. Server.** Create one with Ubuntu 24.04 or newer and an x86-64 (Intel or AMD)
processor. The build does not run on ARM. The smallest size will do, and no database
server is needed: the app keeps its data in an SQLite file.

**2. Domain.** Point the domain's DNS at the server's address.

**3. Site.** Add a site of the type "Other" or "Custom":

- repository `eolabs-io/payload-monitor-ui`, branch `main`
- web directory `/public`
- zero-downtime deployments **on**; this cannot be turned on later
- push to deploy **off**, or Forge deploys before the build exists
- no Composer install

**4. Shared path.** In the site's deployment settings, share `storage` between releases.
Without this, each deploy starts with an empty database.

**5. Environment.** Make three secrets on your own computer:

    echo "base64:$(openssl rand -base64 32)"    # APP_KEY
    openssl rand -hex 32                        # the device key
    openssl rand -hex 32                        # the admin key

Put this in the site's environment, with your domain:

    APP_NAME="Payload Monitor"
    APP_ENV=production
    APP_DEBUG=false
    APP_KEY=
    APP_URL=https://your-domain
    SERVER_HOST=127.0.0.1
    SERVER_PORT=8080
    PAYLOAD_MONITOR_DEVICE_KEY=
    PAYLOAD_MONITOR_ADMIN_KEY=
    LOG_CHANNEL=stderr
    LOG_LEVEL=info
    DB_CONNECTION=sqlite
    DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&synchronous=normal&busy_timeout=5000
    SESSION_DRIVER=database
    CACHE_STORE=database
    QUEUE_CONNECTION=database

The app answers only to the domain in `APP_URL`. If another program on the server uses
port 8080, choose another here and in step 8.

**6. Deploy script.** Replace the whole script with:

    $CREATE_RELEASE()

    cd $FORGE_RELEASE_DIRECTORY
    deploy/prepare_release.sh "${FORGE_VAR_COMMIT:-}"

    $ACTIVATE_RELEASE()

Then deploy once by hand. It takes the newest build.

**7. Background process.** Add one to the site:

- command `./payload-monitor-ui`
- directory `/home/forge/your-domain/current`
- user `forge`, one process, stop signal `SIGTERM`, stop seconds `30`

Then add this as the last line of the deploy script, with the number that Forge gave the process:

    sudo -S supervisorctl restart daemon-12345:*

**8. Nginx.** In the site's Nginx configuration, replace the `location / { ... }` block
with the one below, and remove the `location ~ \.php$ { ... }` block. Leave the lines
that Forge marks as its own.

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

**9. HTTPS.** Add a Let's Encrypt certificate to the site in Forge. Then open
`https://your-domain/up`: it must answer.

**10. Your account.** There is no public sign-up. In a terminal on the server:

    cd /home/forge/your-domain/current && ./payload-monitor-ui user:create

**11. Automatic deploys.** Copy the site's deploy hook URL from Forge into a GitHub
repository secret named `FORGE_DEPLOY_HOOK` (Settings, Secrets and variables, Actions).
Anyone with that URL can start a deploy, so keep it out of files and chat. From then on,
each push to `main` that passes its tests goes live.

**12. The board.** Set its server address to `https://your-domain` and its key to the
server's device key.

## Going back

Run this on the server with the commit of an older build, then restart the background process:

    cd /home/forge/your-domain/current && deploy/prepare_release.sh <commit>

It does not undo database changes. The builds are on the repository's Releases page.

## If it goes wrong

| What you see | Look at |
|---|---|
| `NOT DEPLOYED: ...` in the deploy log | the reason after it; the old version is still running |
| 502 from Nginx | the background process and its log in Forge; the port in steps 5 and 8 |
| 400 on every page | `APP_URL` is not the domain you opened |
| Data is gone after a deploy | `storage` is not shared (step 4) |

## Backups

All data is in `storage/app/database.sqlite`. Nothing backs it up yet. To copy it safely
while the app runs: `sqlite3 storage/app/database.sqlite ".backup copy.sqlite"`.
