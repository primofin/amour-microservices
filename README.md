# AMOUR platform

Containerised microservices monorepo (npm workspaces, Node 24 LTS, TypeScript strict, ESM): React storefront, user / product / cart / notification services, Traefik gateway, MongoDB (one database per service).

```
apps/web                   React client
services/*                 user, product, cart, notification services (each has a README and .env.example)
packages/common            shared auth, errors, logger, env helper, zod schemas
infra/                     mongo init, nginx, api-docs (Swagger UI + openapi.json), elk (filebeat)
docs/                      architecture.md (diagrams), api.md, migration.md (legacy → new map + restore steps)
```

## Features

**Storefront** (editorial, Gymshark-inspired look: white/black palette, square corners, Barlow Condensed + Inter)
- Announcement bar, centred wordmark header with category links, search, account and bag icons; hamburger menu on mobile
- Home: full-bleed hero carousel, "New in" and "Best sellers" product rows, shop-by-category tiles, then the full catalogue
- Category pages (`/women`, `/men`, `/kids`, `/newin`) with title, product count and a "Filter & Sort" panel (newest, best selling, price low/high, relevancy when searching) and pagination
- Product cards: discount (`-25%`) or "Best seller" tag, rating, subtitle, struck-through original price, second photo on hover
- Product page: photo gallery (per-colour photos), sticky details panel, colour swatches, size picker with sold-out sizes disabled, "Only N left", add to bag / buy now
- Colours, sizes and stock: every product can have a stock table (colour × size → units). The bag keeps one line per colour and size, never lets you order more than the stock (also enforced by the API with `409`), and guest bags are capped at the stock when they merge on login
- Bag: guest cart in `localStorage` that merges into the server cart on login; quantity controls and order summary with VAT (`VITE_VAT_RATE`)

**Accounts**: register / login (httpOnly JWT cookie), Google OAuth, forgot / reset password by email, profile editing, rate-limited credential endpoints.

**Admin** (emails in `ADMIN_EMAILS`): add, edit and delete products (price, original price, rating, units sold, images, category, size) and edit colours, sizes and a stock grid per colour and size.

**Platform**: Traefik gateway, one MongoDB database per service, OpenAPI docs at `/api/docs`, optional ELK logging overlay (`docker-compose.logging.yml`), CI to GHCR.

Hero copy, hero/tile images and the announcement text are placeholders in `apps/web/src/lib/config.ts`. 17 of the 36 seeded products use real photos from Wikimedia Commons (free licences, credited at `/credits` and in `packages/common/src/photoCredits.ts`); the rest still use random picsum placeholders. `docker compose run --rm seed` swaps real photos into products that still show a placeholder, and never overwrites photos edited in the admin UI.

## Quick start

```
nvm use && npm install
./scripts/setup-env.sh                 # .env with generated secrets, prints the seed admin login
docker compose up -d --build           # everything, with hot reload
docker compose run --rm seed           # admin + sample products
```

App: http://localhost:8080 · **API docs (Swagger UI): http://localhost:8080/api/docs** · Mailpit (dev email): http://localhost:8025 · Traefik dashboard: http://localhost:8081

## Checks

```
npm run lint && npm run typecheck && npm test && npm run build
./scripts/smoke.sh                     # end-to-end API checks through the gateway (stack must be running)
npm run e2e -w @amour/web              # Playwright browser smoke tests
```

CI (`.github/workflows/ci.yml`): lint, per-workspace typecheck + tests (unchanged services skipped), full-stack e2e, then on `main` one image per service to GHCR tagged with the commit SHA. The deploy job is a disabled placeholder.
