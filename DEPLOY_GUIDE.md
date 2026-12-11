# Deploying BRjogando on a VPS with Coolify

The whole site runs as **one Docker container** built from the `Dockerfile` in this repository: the Nuxt
pages and the Nitro server (live chat over WebSockets, the APIs, the live match jobs, the share
images). [Coolify](https://coolify.io) builds it, puts its proxy in front (domains, HTTPS
certificates), keeps the environment variables and mounts the persistent storage.

```
Visitors ──HTTPS──▶ Coolify proxy (Traefik; ports 80/443, Let's Encrypt certificates)
                      │  X-Forwarded-For: visitor's address
                      ▼
                    brjogando container (port 3000, not published to the internet)
                      │  persistent storage → /app/.data
                      │    chat.sqlite      chat, X posts, custom links, users
                      │    backups/         nightly database copies (Scheduled Task)
                      │    live/            match lists and Brazilian ids (rebuilt if lost)
                      ▼
                    PandaScore API, X oEmbed, news sitemaps, team logo CDNs
```

Why a server and not serverless: the chat (WebSockets), the SQLite database, the in-memory match
lists and their polling job need one process that keeps running.

---

## 1. Requirements

| | |
|---|---|
| **VPS** | Ubuntu 24.04 LTS with Coolify installed. **2 GB RAM** minimum (Coolify itself uses about 500 MB, and `nuxt build` needs about 2 GB while it runs: add swap on smaller servers, see below). 2 vCPU, 30 GB disk. x86-64 or ARM: the image builds on the server for its own architecture. |
| **Domain** | e.g. `brjogando.com.br`, with access to its DNS. |
| **PandaScore token** | The free plan's token. |
| **Repository access** | Coolify's GitHub App, or a deploy key for a private repository. |

Server location and the privacy policy: LGPD covers keeping visitors' data (chat senders' IPs and
devices) abroad. If the VPS is outside Brazil, check `app/pages/institutional/privacy.vue` says so.

### Coolify on a fresh VPS

```bash
# as root
apt update && apt upgrade -y
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Open `http://<server-ip>:8000`, create the admin account, and set up the server (localhost) when
asked. Then:

- **Firewall**: allow 22, 80 and 443 (and 8000 only until Coolify has its own domain with HTTPS).
- **Swap** on servers with 2 GB or less, so the build isn't killed:
  ```bash
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ```
- SSH with keys only (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).

---

## 2. DNS

Point the domain at the VPS **before the first deploy**: the proxy asks Let's Encrypt for a
certificate as soon as the domain is set, and Let's Encrypt checks the domain points at this server.

| Type | Name | Value |
|---|---|---|
| A | `@` | VPS IPv4 |
| AAAA | `@` | VPS IPv6 (if any) |
| A / AAAA | `www` | same (optional) |

Check with `dig +short brjogando.com.br`. If the domain points at Netlify today, changing these
records is when traffic moves to the VPS.

---

## 3. Create the application in Coolify

1. **Projects → (your project) → + New → Application**, from your GitHub repository (GitHub App or
   deploy key).
2. **Branch**: the one you deploy (e.g. `master`).
3. **Build Pack: Dockerfile** (not Nixpacks). Dockerfile location: `/Dockerfile`, base directory `/`.
4. **General**:
   - **Domains**: `https://brjogando.com.br` (add `https://www.brjogando.com.br` separated by a comma
     if you use `www`). The `https://` makes Coolify get a certificate and redirect HTTP to HTTPS.
   - **Ports Exposes**: `3000`.
   - **Ports Mappings**: leave **empty**. The container must only be reachable through the proxy;
     a published port would let anyone bypass it and fake the visitor IP header.
5. **Persistent Storage → + Add → Volume mount**:
   - Name: `brjogando-data`
   - Destination path: **`/app/.data`**

   Without it, every deploy starts with an empty database (chat history, X posts and links lost).
6. **Health check** (Advanced / Health Check): enabled, path `/api/matches?occurrence=running`,
   port `3000`, method GET. (The image also declares the same check as a Docker `HEALTHCHECK`.)
   It answers from memory, so it's cheap and doesn't touch PandaScore.

---

## 4. Environment variables

In the application's **Environment Variables** tab. All of them are **runtime** variables: leave
"Available at build time" (or "Build Variable") **off**, so secrets never end up in image layers. The
build doesn't need any of them.

| Variable | Required | Value |
|---|---|---|
| `API_PANDASCORE_TOKEN` | yes | Your PandaScore token. Every match comes through it. |
| `NUXT_ADMIN_TOKEN` | yes | A long random password for `/admin` (`openssl rand -base64 32`). Without it, the admin panel is switched off in production. |
| `NUXT_PUBLIC_SITE_URL` | yes | `https://brjogando.com.br`. Share links and preview images (og:url, og:image) are built from it; without it they point at the container's internal address. |
| `NUXT_CHAT_CLIENT_IP_HEADER` | yes | `x-forwarded-for`. The header the proxy puts the visitor's address in. Chat messages and X posts record the sender's IP (privacy policy), and rate limits work per visitor. Without it, everyone appears as the proxy's address. |

Already set by the image, change only if you know why:

| Variable | Default | |
|---|---|---|
| `NUXT_CHAT_DB_PATH` | `/app/.data/chat.sqlite` | Must stay inside the persistent storage. |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Matches "Ports Exposes". |
| `NODE_ENV` | `production` | |
| `NODE_NO_WARNINGS` | `1` | Hides Node's "SQLite is experimental" notice on every start. |

Optional, for backups (section 7): `BACKUP_KEEP_DAYS` (default `14`).

**Behind Cloudflare's proxy** (orange cloud): the last address in X-Forwarded-For is then
Cloudflare's. Use `NUXT_CHAT_CLIENT_IP_HEADER=cf-connecting-ip` instead, and make sure only
Cloudflare can reach the server, or that header can be faked.

---

## 5. Deploy

Click **Deploy**. The first build takes a few minutes (dependencies, then `nuxt build`). Follow it in
**Deployments**, then the running container's output in **Logs**. Within a minute of starting:

```
Listening on http://0.0.0.0:3000
[live] Brazilian ids: 890 teams, 2441 players
```

(The numbers change over time.) `[live] refresh failed: PandaScore HTTP 401` means the token is wrong.

### Check

- `https://brjogando.com.br` opens with a valid certificate, with live and upcoming matches.
- A match modal: lineups, head-to-head, road to the title. The chat connects (send a test message).
- `/admin` accepts your `NUXT_ADMIN_TOKEN`. In its list of X posts, your own IP shows for a post you
  add, not the proxy's. That confirms `NUXT_CHAT_CLIENT_IP_HEADER`.
- Share previews: paste `https://brjogando.com.br/partida/<id>` in the
  [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/), WhatsApp, X or Discord.

---

## 6. Updates

- **Automatic**: with the GitHub App, Coolify deploys every push to the branch (toggle "Auto Deploy").
- **By hand**: **Deploy** (or **Redeploy**) in the application.

Coolify starts the new container, waits for its health check, then stops the old one. For those few
seconds both run against the same database (SQLite handles that) and both poll PandaScore. Chat
clients reconnect by themselves.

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
`<Mountpoint>/backups/` with `rclone` or `rsync` to encrypted storage. They contain chat senders'
IPs and devices: keep them private, and not for long. The privacy policy promises those records are
cleared after 12 months.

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

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| No certificate / browser warning | DNS doesn't point at the VPS yet, or ports 80/443 are closed (firewall or the provider's panel). Fix it and redeploy. |
| Build fails with `Killed` or `JavaScript heap out of memory` | Not enough RAM for `nuxt build`: add swap (section 1). |
| `npm ci` fails in the build | `package-lock.json` is out of sync with `package.json`: run `npm install` locally and commit the lock file. The build uses npm 11 (see the Dockerfile). |
| No matches, logs say `HTTP 401` | Wrong `API_PANDASCORE_TOKEN`. Fix it and redeploy (variables apply on restart). |
| Logs say `HTTP 429` | Over PandaScore's limit: something else uses the same token (an old Netlify site?). One token per running copy. |
| Chat history gone after a deploy | No persistent storage on `/app/.data` (section 3, step 5). |
| Every chat message has the same IP and country | `NUXT_CHAT_CLIENT_IP_HEADER` missing or wrong for your proxy (section 4). |
| `/admin` rejects every password | `NUXT_ADMIN_TOKEN` unset (production then refuses all logins) or different from what you type. |
| Share previews point at an internal address | `NUXT_PUBLIC_SITE_URL` unset. |
| Health check failing, container restarting | Look at **Logs**: usually the app crashing on start. The check URL must be `/api/matches?occurrence=running` on port 3000. |
| Chat doesn't connect | Something in front blocks WebSockets. Coolify's proxy passes them; a CDN may need WebSockets switched on. |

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

Then open http://localhost:3000.

---

## Files involved

| File | What it does |
|---|---|
| `Dockerfile` | Two stages: build with every dependency (npm 11, `nuxt build`), then a runtime image with only `.output` and the backup script, running as the `node` user, with a health check. |
| `.dockerignore` | Keeps `node_modules`, `.data`, `.env` files and design sources out of the build. |
| `deploy/backup.mjs` | Database backup from inside the running container (Scheduled Task). |
