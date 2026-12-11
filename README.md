# AMOUR platform

Containerised microservices monorepo (npm workspaces, Node 24 LTS, TypeScript strict, ESM): React storefront, user / product / cart / order / notification services, Traefik gateway, MongoDB (one database per service).

![AMOUR demo: browse, product page, bag, login, wishlist, checkout, API docs](docs/media/demo.gif)

*A walk through the app: home, category, product (colour, size, stock), guest bag, login with bag merge, wishlist, checkout, and the Swagger API docs.*

## Architecture

```mermaid
flowchart LR
  Browser([Browser]) --> Traefik{{"Traefik gateway<br/>path routing · rate limit · health checks"}}
  Traefik -->|"/"| Web["web (React SPA, nginx)"]
  Traefik -->|"/api/docs"| Docs["api-docs (Swagger UI)"]
  Traefik -->|"/api/v1/auth, users"| User[user-service]
  Traefik -->|"/api/v1/products, wishlist"| Product[product-service]
  Traefik -->|"/api/v1/cart"| Cart[cart-service]
  Traefik -->|"/api/v1/orders"| Order[order-service]
  Cart --> Product
  Order --> Cart
  Order -->|"stock reserve / release / sold"| Product
  Order -->|"Checkout Session"| Stripe([Stripe test mode])
  User --> Notify[notification-service] -->|SMTP| Mail([Mailpit / SendGrid])
  User --- UDB[(user_db)]
  Product --- PDB[(product_db)]
  Cart --- CDB[(cart_db)]
  Order --- ODB[(order_db)]
```

One origin for the browser (no CORS), one MongoDB database and one least-privilege Mongo user per service, JSON logs with a propagated `x-request-id`. Full diagrams (request flows for cart and checkout, trade-offs, security notes): [`docs/architecture.md`](docs/architecture.md).

| Piece | Tech |
|---|---|
| Storefront | React 19, Vite, React Router, TanStack Query, Zustand (guest cart), SCSS |
| Services | Node 24, TypeScript (strict, ESM), Express 5, Zod validation, pino logging |
| Data | MongoDB 8, one database per service |
| Gateway | Traefik v3 (Docker provider, per-route health checks, rate limiting) |
| Payments / email | Stripe Checkout (test mode), SMTP (Mailpit in dev, SendGrid in prod) |
| Quality | ESLint, Vitest, Playwright e2e, GitHub Actions CI, images pushed to GHCR |


Repository layout:

```
apps/web                   React client
services/*                 user, product, cart, order, notification services (each has a README and .env.example)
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
- Checkout (Stripe **test mode**, for demos): address form, then Stripe's hosted payment page, a confirmation page with the order number, "My orders" in the account area. See [Payments](#payments-stripe-test-mode)

**Reviews**: logged-in shoppers rate (1-5 stars) and comment on a product page, one review per product (sending another replaces it). The product's `rating` becomes the average of its reviews; authors and admins can delete reviews.

**Wishlist**: a heart on every product card and product page saves it for logged-in users (guests are sent to log in); the list is under Account → saved.

**Orders**: the bag becomes a pending order with prices and stock re-read from the services (never trusted from the browser); stock is reserved while the payment is open, counted as sold once Stripe confirms, and released if the shopper cancels or abandons the checkout. Admins see every order under Account → All orders.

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

## Deploying

Single server with HTTPS (Traefik + Let's Encrypt, works without a domain via sslip.io): see [`docs/deployment.md`](docs/deployment.md) and `docker-compose.prod.yml`.

## Payments (Stripe test mode)

Checkout uses Stripe's hosted payment page, so no card data ever touches this code. It stays switched off until you add a **test** key:

1. Create a free Stripe account and copy the secret test key (`sk_test_…`) from https://dashboard.stripe.com/test/apikeys
2. Put it in your local `.env` yourself (never in chat, never committed): `STRIPE_SECRET_KEY=sk_test_...`
3. `docker compose up -d order-service` (restarts it with the key)
4. Pay with the test card `4242 4242 4242 4242`, any future expiry, any CVC.

Without a key, checkout answers `503 payments_not_configured` and the web app says payments are not set up; nothing is reserved. There is no webhook: when the shopper returns from Stripe, order-service asks Stripe whether the session was paid, so no Stripe CLI is needed locally. If the shopper closes the tab before returning, the order stays `pending` and its stock is released the next time orders are read after the Stripe session expired (about 30 minutes). Details: `docs/architecture.md`.

An existing dev database needs the new `order_service` Mongo user once (the init script only runs on an empty volume):

```
set -a; . ./.env; set +a
docker compose exec mongo mongosh -u root -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --eval \
  "db.getSiblingDB('order_db').createUser({user:'order_service',pwd:'$MONGO_ORDER_SERVICE_PASSWORD',roles:[{role:'readWrite',db:'order_db'}]})"
```

(`./scripts/setup-env.sh` only fills a new `.env`; add `MONGO_ORDER_SERVICE_PASSWORD=<random>` and `STRIPE_SECRET_KEY=` to an older one.)

## Checks

```
npm run lint && npm run typecheck && npm test && npm run build
./scripts/smoke.sh                     # end-to-end API checks through the gateway (stack must be running)
npm run e2e -w @amour/web              # Playwright browser smoke tests
```

CI (`.github/workflows/ci.yml`): lint, per-workspace typecheck + tests (unchanged services skipped), full-stack e2e, then on `main` one image per service to GHCR tagged with the commit SHA. The deploy job is a disabled placeholder.
