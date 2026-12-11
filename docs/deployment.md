# Deploying to a single server (Docker Compose + HTTPS)

Target: one Linux VPS (Ubuntu 22.04/24.04, 2 GB RAM or more), everything in containers, Traefik terminating HTTPS
with a free Let's Encrypt certificate. No domain needed: `<ip-with-dashes>.sslip.io` resolves to your server's IP
and Let's Encrypt will issue a certificate for it. Move to your own domain later by changing `DOMAIN` and `PUBLIC_URL`.

## 1. Server

1. Create the VPS and note its public IPv4, e.g. `203.0.113.10`. Your host is then `203-0-113-10.sslip.io`.
2. Firewall: allow **22** (SSH), **80** and **443**. Nothing else (MongoDB and the services are not published).
3. Install Docker: `curl -fsSL https://get.docker.com | sh`, then `sudo usermod -aG docker $USER` and log in again.

## 2. Code and secrets

```
git clone git@github.com:primofin/amour-microservices.git amour && cd amour   # private repo: add a deploy key first
./scripts/setup-env.sh          # generates .env with random secrets (prints the seed admin login)
```

Edit `.env` on the server:

```
DOMAIN=203-0-113-10.sslip.io
ACME_EMAIL=you@example.com
PUBLIC_URL=https://203-0-113-10.sslip.io
COOKIE_SECURE=true
ADMIN_EMAILS=you@example.com            # accounts with these emails are admins (see step 4)
STRIPE_SECRET_KEY=sk_test_...           # optional, TEST key only; type it on the server yourself
SMTP_HOST=smtp.sendgrid.net             # real SMTP, or password-reset emails go nowhere
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=<your key>
MAIL_FROM="AMOUR <no-reply@your-verified-sender>"
```

`.env` holds every secret; never commit it. Keep a copy in your password manager: losing `MONGO_*` passwords after
the database volume exists means you cannot log in to Mongo.

## 3. Start

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

Always pass both `-f` files. A bare `docker compose up` would load the dev override (hot reload, no HTTPS).
The first request to `https://<DOMAIN>` can take ~20 s while the certificate is issued; if it fails, read
`docker compose logs traefik` (usual causes: port 443 blocked, or `DOMAIN` does not resolve to this server).

## 4. First admin and sample data

The seed script needs `tsx`, which production images do not ship. Two options:

- **Admin only (simplest):** open the site, register with the email you put in `ADMIN_EMAILS`. That account is an admin
  (Account → add/edit products). Then create products in the UI.
- **Sample catalogue:** from your laptop, run the seed against the server's database through an SSH tunnel, or
  temporarily run `docker compose -f docker-compose.yml -f docker-compose.override.yml run --rm seed` on the server
  (it builds the dev image; idempotent), then keep using the prod command above.

## 5. Updating

```
git pull && docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

### Optional: deploy from CI instead of building on the server

CI already pushes one image per service to GHCR tagged with the commit SHA. To use them: make the packages public
(or `docker login ghcr.io` on the server), set `REGISTRY=ghcr.io/primofin` and `IMAGE_TAG=<sha>` in `.env`, and
run `docker compose -f docker-compose.yml -f docker-compose.prod.yml pull && ... up -d` (no `--build`).
To automate it, follow the comment on the `deploy` job in `.github/workflows/ci.yml` (secrets `DEPLOY_HOST`,
`DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PATH`, then flip `if: false`).

## 6. Backups

All data lives in the `mongo-data` volume. Nightly dump (add to cron):

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T mongo sh -c \
  'mongodump -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' \
  > backup-$(date +%F).archive.gz
```

Copy the file off the server. Restore with `mongorestore --archive --gzip` the same way.

## Things to know

- **Google login:** needs HTTPS and a redirect URI of `${PUBLIC_URL}/api/v1/auth/google/redirect` registered in Google Cloud.
  Google may reject `sslip.io` hosts for OAuth consent screens; a real domain avoids that.
- **Stripe:** keep a `sk_test_` key; this setup has no webhook, so it is a demo flow, not real payments.
- **Traefik dashboard** is not exposed in production (port 8081 stays inside the container).
- **Traefik and the Docker socket:** mounted read-only but still sensitive; see `docs/architecture.md`.
- The logging overlay (ELK) is dev-only; do not add it to the server.
