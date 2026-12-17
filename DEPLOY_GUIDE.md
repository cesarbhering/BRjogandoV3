# Deploying BRjogando on a VPS with Coolify and Cloudflare

The whole site runs as **one Docker container** built from the `Dockerfile` in this repository: the Nuxt
pages and the Nitro server (live chat over WebSockets, the APIs, the live match jobs, the share
images). [Coolify](https://coolify.io) builds and runs it, keeps the environment variables and mounts
the persistent storage. [Cloudflare](https://cloudflare.com) sits in front: visitors only ever talk
to Cloudflare, which serves HTTPS with its own certificate and reaches the VPS through a
**Cloudflare Tunnel**.

```
Visitors ──HTTPS──▶ Cloudflare edge (certificate, CDN cache for images, WAF, bot protection)
                      │  CF-Connecting-IP: visitor's address
                      ▼
                    Cloudflare Tunnel (encrypted; cloudflared on the VPS dials out)
                      │
                      ▼
                    Coolify proxy (Traefik, plain HTTP on the VPS only)
                      ▼
                    brjogando container (port 3000, not published)
                      │  persistent storage → /app/.data
                      │    chat.sqlite      chat, X posts, custom links, users
                      │    backups/         nightly database copies (Scheduled Task)
                      │    live/            match lists and Brazilian ids (rebuilt if lost)
                      ▼
                    PandaScore API, X oEmbed, news sitemaps, team logo CDNs
```

The tunnel is an outbound connection from the VPS to Cloudflare, so the VPS needs **no open web
ports and no certificates of its own**. Nobody can reach the app except through Cloudflare.

Why a server and not serverless: the chat (WebSockets), the SQLite database, the in-memory match
lists and their polling job need one process that keeps running.

---

## 1. Requirements

| | |
|---|---|
| **VPS** | Ubuntu 24.04 LTS with Coolify installed. **2 GB RAM** minimum (Coolify itself uses about 500 MB, and `nuxt build` needs about 2 GB while it runs: add swap on smaller servers, see below). 2 vCPU, 30 GB disk. x86-64 or ARM: the image builds on the server for its own architecture. |
| **Cloudflare** | A Cloudflare account (the free plan is enough) with the domain on Cloudflare's nameservers, and Zero Trust enabled (free) for the tunnel. |
| **PandaScore token** | The free plan's token. |
| **Repository access** | Coolify's GitHub App, or a deploy key for a private repository. |

**Privacy policy**: Cloudflare handles every visitor's IP address and may set security cookies, and
the VPS location matters under the LGPD. `app/pages/institutional/privacy.vue` lists Cloudflare
(added 2026-12-11). If the VPS is outside Brazil, check the policy says so, and keep it in step with
any other service you add in Cloudflare (for example Web Analytics).

### Coolify on a fresh VPS

```bash
# as root
apt update && apt upgrade -y
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Open `http://<server-ip>:8000`, create the admin account, and set up the server (localhost) when
asked. Then:

- **Firewall**: allow SSH only. The site arrives through the tunnel, so ports 80 and 443 stay closed.
  Port 8000 (Coolify's dashboard) can stay open only until the dashboard has its own tunnel hostname
  (section 2, optional).
  ```bash
  ufw allow OpenSSH
  ufw enable
  ```
- **Swap** on servers with 2 GB or less, so the build isn't killed:
  ```bash
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ```
- SSH with keys only (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).

> Docker publishes container ports past `ufw`. Keep every application's **Ports Mappings** empty in
> Coolify (section 3) so nothing is reachable except through the tunnel.

---

## 2. Cloudflare Tunnel

1. **Cloudflare dashboard → Zero Trust → Networks → Tunnels → Create a tunnel** → type
   **Cloudflared**, name it (e.g. `brjogando-vps`). Copy the **tunnel token** it shows (the long
   string after `--token` in the install command).
2. **Run cloudflared on the VPS.** In Coolify: **+ New → Service → Cloudflared**, paste the token
   into its `TUNNEL_TOKEN` variable, and deploy it. In Cloudflare, the tunnel's status turns
   **Healthy**.
3. **Public hostname** (the tunnel's *Public Hostname* tab → *Add a public hostname*):

   | Field | Value |
   |---|---|
   | Subdomain | empty (for `brjogando.com.br`); add another one with `www` if you use it |
   | Domain | `brjogando.com.br` |
   | Service type | `HTTP` |
   | URL | Coolify's proxy as cloudflared sees it: `localhost:80` when cloudflared runs on the host network (Coolify's Cloudflared service does). Installed some other way? Use the address from which it reaches Coolify's proxy on port 80. |

   Cloudflare creates the DNS record (a proxied CNAME to the tunnel) by itself. If an older `A`
   record for the same name exists (from Netlify, for example), delete it first.
4. **Optional: the Coolify dashboard through the tunnel too.** Add a hostname such as
   `coolify.brjogando.com.br` → `HTTP` → `localhost:8000`, and protect it with **Zero Trust → Access →
   Applications** (only your email can log in). Then close port 8000 in the firewall.

### Cloudflare settings for the site

| Where | Setting | Why |
|---|---|---|
| SSL/TLS → Overview | **Full** or **Full (strict)** | Traffic through the tunnel is encrypted whatever this says; avoid **Flexible**, which other tools and redirects misbehave with. |
| SSL/TLS → Edge Certificates | **Always Use HTTPS** on, Minimum TLS 1.2, **Automatic HTTPS Rewrites** on | Cloudflare's edge certificate is the only one visitors see; it renews by itself. HSTS can be enabled here once everything works. |
| Network | **WebSockets** on (the default) | The live chat runs over Socket.IO WebSockets. |
| Speed → Optimization | **Rocket Loader off** | It rewrites script loading and breaks Nuxt's hydration (dead buttons, broken chat). |
| Caching | No "Cache Everything" rule for pages | Pages depend on the language cookie and live data. By default Cloudflare caches only static files (scripts, styles, images), which is what we want: share images (`/og/match/*.png`) and `/og-home.png` get cached at the edge, saving the server work. `/api/*` answers `no-store` and is never cached. |
| Security → Bots | Careful with **Bot Fight Mode** | It can challenge the link-preview bots of WhatsApp, X, Discord or Telegram, and then shared links show no preview. If previews fail (section 5), switch it off or add a WAF skip rule for those user agents (`facebookexternalhit`, `WhatsApp`, `Twitterbot`, `Discordbot`, `TelegramBot`, `Slackbot`, `LinkedInBot`). |

---

## 3. Create the application in Coolify

1. **Projects → (your project) → + New → Application**, from your GitHub repository (GitHub App or
   deploy key).
2. **Branch**: the one you deploy (e.g. `master`).
3. **Build Pack: Dockerfile** (not Nixpacks). Dockerfile location: `/Dockerfile`, base directory `/`.
4. **General**:
   - **Domains**: **`http://brjogando.com.br`**, with **http**, not https (add `http://www.brjogando.com.br`
     separated by a comma if you use `www`). HTTPS ends at Cloudflare. With `https://`, Coolify's proxy
     would try to get a Let's Encrypt certificate (impossible without open ports) and redirect HTTP
     to HTTPS, which loops behind the tunnel ("too many redirects").
   - **Ports Exposes**: `3000`.
   - **Ports Mappings**: leave **empty**.
5. **Persistent Storage → + Add → Volume mount**:
   - Name: `brjogando-data`
   - Destination path: **`/app/.data`**

   Without it, every deploy starts with an empty database (chat history, X posts and links lost).
6. **Health check** (Advanced / Health Check): enabled, path `/api/matches?occurrence=running`,
   port `3000`, method GET. (The image also declares the same check as a Docker `HEALTHCHECK`.)
   Keep that path and query exactly: `/api` refuses whatever doesn't come from our pages (403), except this one
   address asked from inside the container (`server/security/apiAccess.js`). An outside uptime monitor should
   watch `/` or `/robots.txt`, not `/api`.
   It answers from memory, so it's cheap and doesn't touch PandaScore.

---

## 4. Environment variables

In the application's **Environment Variables** tab. All of them are **runtime** variables: leave
"Available at build time" (or "Build Variable") **off**, so secrets never end up in image layers. The
build doesn't need any of them.

| Variable | Required | Value |
|---|---|---|
| `API_PANDASCORE_TOKEN` | yes | Your PandaScore token. Every match comes through it. |
| `NUXT_ADMIN_TOKEN` | yes | A long random password for `/admin` (`openssl rand -base64 32`). Without it, production refuses every admin login. |
| `NUXT_PUBLIC_SITE_URL` | yes | `https://brjogando.com.br`, with **https** (the public address, as visitors see it). Share links and preview images (og:url, og:image) are built from it. |
| `NUXT_CHAT_CLIENT_IP_HEADER` | yes | **`cf-connecting-ip`**, the header in which Cloudflare passes the visitor's address. |

**Why `cf-connecting-ip`.** Chat messages and X posts record the sender's IP (the privacy policy says
why), the chat flag comes from it, and rate limits count per visitor. Behind the tunnel, the
app's own peer is the local proxy, and the last address in `X-Forwarded-For` is the tunnel's,
the same internal address for everyone. Cloudflare's `CF-Connecting-IP` is the visitor's real
address. It can be trusted because the app is reachable **only** through the tunnel: never publish
its port.

Optional, for viewer counts on live matches (`server/live/viewers.js`). Each platform works on its
own; without its key, its streams just show no count:

| Variable | Value |
|---|---|
| `NUXT_FIREBASE_SERVICE_ACCOUNT` | Service account file of the Firebase project, in base64 (`base64 -i file.json \| pbcopy`), for the phone app's notifications. **Secret.** Without it none are sent. |
| `TWITCH_API_KEY` | `<client id>:<client secret>` of a **Confidential** app at dev.twitch.tv (no OAuth redirect needed; any `https://localhost` works). |
| `KICK_API_KEY` | `<client id>:<client secret>` of an app in Kick's Settings → Developer (scope "Read channel information"). |
| `YOUTUBE_API_KEY` | A YouTube Data API v3 key from Google Cloud. Free quota 10,000 units a day; the job keeps searches under 6,000. |
| `STARTGG_TOKEN` | start.gg token, for the fighting games; expires after a year |
| `UFCALENDAR_API_KEY` | UFCalendar key, for UFC start times and main-event winners (free: 100 requests a month; runtime only) |
| `STEAM_API_KEY` | Steam Web API key (steamcommunity.com/dev/apikey, domain brjogando.com.br), for each player's numbers in Dota 2's live games. Without it, OpenDota's live data only. |

Already set by the image, change only if you know why:

| Variable | Default | |
|---|---|---|
| `NUXT_CHAT_DB_PATH` | `/app/.data/chat.sqlite` | Must stay inside the persistent storage. |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Matches "Ports Exposes". |
| `NODE_ENV` | `production` | |
| `NODE_NO_WARNINGS` | `1` | Hides Node's "SQLite is experimental" notice on every start. |

Optional, for backups (section 7): `BACKUP_KEEP_DAYS` (default `14`).

Variables apply when the container starts: after changing one, **Restart** (or redeploy).

---

## 5. Deploy and check

Click **Deploy**. The first build takes a few minutes (dependencies, then `nuxt build`). Follow it in
**Deployments**, then the running container's output in **Logs**. Within a minute of starting:

```
Listening on http://0.0.0.0:3000
[live] Brazilian ids: 890 teams, 2441 players
```

(The numbers change over time.) `[live] refresh failed: PandaScore HTTP 401` means the token is wrong.

**Check:**

- `https://brjogando.com.br` opens, with live and upcoming matches. From a terminal:
  `curl -sI https://brjogando.com.br` shows `server: cloudflare` and a `cf-ray` header.
- A match modal: lineups, head-to-head, road to the title. The chat connects (send a test message).
- **Visitor IPs**: open `/admin` with your `NUXT_ADMIN_TOKEN`, add an X post to a match from the
  site, and look at it in the admin list. It must show **your** public IP (compare with
  https://ifconfig.me), not a `172.x`, `10.x` or `127.0.0.1` address. A private address means
  `NUXT_CHAT_CLIENT_IP_HEADER` isn't `cf-connecting-ip`.
- **Share previews**: paste `https://brjogando.com.br/partida/<id>` in the
  [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/), WhatsApp, X or Discord.
  If there's no preview, check Cloudflare's bot protection (section 2).

---

## 6. Updates

- **Automatic**: with the GitHub App, Coolify deploys every push to the branch (toggle "Auto Deploy").
- **By hand**: **Deploy** (or **Redeploy**) in the application.

Coolify starts the new container, waits for its health check, then stops the old one. For those few
seconds both run against the same database (SQLite handles that) and both poll PandaScore. Chat
clients reconnect by themselves.

Cloudflare keeps cached static files after a deploy, but Nuxt's script and style names change with
every build, so visitors get the new ones. If a changed image in `public/` keeps showing the old
version, purge it in **Caching → Configuration → Purge Cache** (or change its file name or `?v=`).

**Rollback**: in **Deployments**, redeploy an earlier commit. Migrations in `server/chat/db.js` only
add things, so an older version runs on a newer database.

---

## 7. Backups

The image ships `deploy/backup.mjs`. It copies the database while the app runs (SQLite
`VACUUM INTO`) into `/app/.data/backups/` and deletes copies older than 14 days.

**Scheduled Tasks → + Add** in the application:

| Field | Value |
|---|---|
| Name | `database backup` |
| Command | `node /app/deploy/backup.mjs` |
| Frequency | `30 4 * * *` (every day at 04:30) |
| Container | the app (the only one) |

Run it once by hand to check, then look at the task's log. You should see
`backup written: /app/.data/backups/chat-….sqlite`.

**Off the server**: those copies sit on the same disk as the database, so they don't survive losing
the VPS. Copy them elsewhere from the host. Find the volume's folder with
`docker volume ls | grep brjogando-data` and `docker volume inspect <name>` ("Mountpoint"), then copy
`<Mountpoint>/backups/` with `rclone` or `rsync` to encrypted storage (Cloudflare R2 works with
`rclone`). They contain chat senders' IPs and devices: keep them private, and not for long. The
privacy policy promises those records are cleared after 12 months.

**Restore** (on the host, as root):

```bash
# 1. Stop the application in Coolify (Stop button).
# 2. The volume's name:
docker volume ls | grep brjogando-data
# 3. Put a backup in place of the database (1000 is the container's "node" user):
docker run --rm -v <volume-name>:/data alpine sh -c '
  cp /data/backups/chat-YYYY-MM-DD-HH-MM.sqlite /data/chat.sqlite &&
  rm -f /data/chat.sqlite-wal /data/chat.sqlite-shm &&
  chown 1000:1000 /data/chat.sqlite'
# 4. Start the application in Coolify.
```

The `live/` folder needs no backup: it's rebuilt from PandaScore on start (about 40 requests).

---

## 8. After moving off Netlify

- Stop Netlify's builds for the site (or delete it). Two running copies would share the same
  PandaScore budget of 1,000 requests an hour.
- Consider a new PandaScore token for the VPS, then revoke the old one.
- Delete the token from the Netlify site's environment variables.
- In Cloudflare DNS, remove leftover records that pointed at Netlify.

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Cloudflare error **502 / 1033** ("Bad gateway", "Argo Tunnel error") | The tunnel is down (cloudflared stopped: check its service in Coolify and the tunnel's status in Zero Trust), or the public hostname's URL doesn't reach Coolify's proxy. |
| **404** from Coolify's proxy (plain "404 page not found") | The tunnel reaches the proxy, but no application has this domain: the app's **Domains** must match the hostname exactly (`http://brjogando.com.br`). |
| **Too many redirects** | The app's domain in Coolify is `https://…` (make it `http://…`), or SSL mode is Flexible with a redirect somewhere. |
| Build fails with `Killed` or `JavaScript heap out of memory` | Not enough RAM for `nuxt build`: add swap (section 1). |
| `npm ci` fails in the build | `package-lock.json` is out of sync with `package.json`: run `npm install` locally and commit the lock file. The build uses npm 11 (see the Dockerfile). |
| No matches, logs say `HTTP 401` | Wrong `API_PANDASCORE_TOKEN`. Fix it and restart. |
| Logs say `HTTP 429` | Over PandaScore's limit: something else uses the same token (an old Netlify site?). One token per running copy. |
| Chat history gone after a deploy | No persistent storage on `/app/.data` (section 3, step 5). |
| Every chat message has the same IP and no country (or a private `172.x` address) | `NUXT_CHAT_CLIENT_IP_HEADER` isn't `cf-connecting-ip` (section 4). |
| `/admin` rejects every password | `NUXT_ADMIN_TOKEN` unset (production then refuses all logins) or different from what you type. |
| Share previews missing | Cloudflare's bot protection challenges the preview bots (section 2), or `NUXT_PUBLIC_SITE_URL` is unset or not `https://`. |
| Buttons dead, chat broken, but no server errors | Rocket Loader is on (section 2). |
| Chat doesn't connect | WebSockets switched off in Cloudflare (Network). |
| Health check failing, container restarting | Look at **Logs**: usually the app crashing on start. The check URL must be `/api/matches?occurrence=running` on port 3000. |

---

## Running the image without Coolify

Useful for testing the production build on your machine:

```bash
docker build -t brjogando .
docker run --rm -p 3000:3000 \
  -e API_PANDASCORE_TOKEN=… \
  -e NUXT_ADMIN_TOKEN=… \
  -e NUXT_PUBLIC_SITE_URL=http://localhost:3000 \
  -v brjogando-data:/app/.data \
  brjogando
```

Then open http://localhost:3000. (No `NUXT_CHAT_CLIENT_IP_HEADER` here: there's no proxy in front.)

---

## Files involved

| File | What it does |
|---|---|
| `Dockerfile` | Two stages: build with every dependency (npm 11, `nuxt build`), then a runtime image with only `.output` and the backup script, running as the `node` user, with a health check. |
| `.dockerignore` | Keeps `node_modules`, `.data`, `.env` files and design sources out of the build. |
| `deploy/backup.mjs` | Database backup from inside the running container (Scheduled Task). |
