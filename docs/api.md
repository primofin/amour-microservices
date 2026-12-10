# API (v1)

> **Interactive docs:** http://localhost:8080/api/docs (Swagger UI, "Try it out" included). The OpenAPI 3.1 document is generated from the services' own Zod schemas (`packages/common/src/openapi.ts` -> `infra/api-docs/openapi.json`), and tests fail if it disagrees with the real routes. This page is a readable summary; when they differ, trust the Swagger UI.

All paths are under `/api/v1` on the gateway (`http://localhost:8080`). JSON in and out. Auth: `access_token` httpOnly cookie (set by login/register) or `Authorization: Bearer <jwt>`.

Errors share one envelope: `{ "error": { "code", "message", "details?" } }`. Validation failures are `400 validation_error` with `details: [{ path, message }]`. Codes: `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409, `upstream_error` 502, `internal_error` 500.

## user-service

| Method & path | Auth | Body / notes | Response |
|---|---|---|---|
| `POST /auth/register` | – | `{ username (6–50), email, password (8–128), firstName?, lastName? }`. `isAdmin`/`isBan` are ignored | `201 { user }` + cookie |
| `POST /auth/login` | – | `{ identifier (username or email), password }` | `200 { user }` + cookie; `401` for any bad credentials; `403` banned |
| `POST /auth/logout` | – | | `204`, cookie cleared |
| `GET /auth/me` | yes | | `{ user }` |
| `POST /auth/forgot-password` | – | `{ email }` | `200 { message }`, identical for unknown emails |
| `POST /auth/reset-password/:token` | reset token | `{ password }` | `200`; `400` invalid/expired/used link |
| `GET /auth/google` → `GET /auth/google/redirect` | – | OAuth code flow with `state` cookie; `501` if not configured | `302` to `PUBLIC_URL` with cookie |
| `GET /users/:id` | self or admin | | `{ user }` |
| `PATCH /users/:id` | self or admin | `{ email?, firstName?, lastName? }` (roles cannot be changed) | `{ user }`; `409` duplicate email |
| `DELETE /users/:id` | self or admin | | `204` |
| `PATCH /users/:id/password` | self only | `{ oldPassword, newPassword }` | `204`; `400` wrong old password |

`user`: `{ _id, username?, firstName?, lastName?, email, avatar?, google?: { name }, isAdmin, isBan, date }`. The password hash is never returned.

## product-service

| Method & path | Auth | Notes |
|---|---|---|
| `GET /products?category=&q=&variant=&ids=&sort=&page=&limit=` | – | `ids` is comma separated (max 100). `limit` 1–100 (default 20). `q` uses a text index on name + description. `sort`: `newest` (default; relevance when searching), `sold`, `priceAsc`, `priceDesc`; an explicit `sort` also overrides relevance. Returns `{ items, total, page, limit }` |
| `GET /products/:id` | – | `404` if unknown |
| `POST /products` | admin | `{ name, price ≥ 0, originalPrice?, rating? (0–5), sold? (int ≥ 0), images[≥1], description?, category, variants?, size?, colors?, skus? }` → `201 product`. `size` is required unless `skus` is given. `originalPrice` must be greater than `price` (`400` otherwise) |
| `PATCH /products/:id` | admin | any subset of the create fields (`price: 0` is valid). `originalPrice: null` removes the discount. The discount rule is checked against the stored price when only one side changes (`400`) |
| `DELETE /products/:id` | admin | `204` |

`product`: `{ _id, name, price, originalPrice?, rating?, sold, images[], description?, category, variants?, size? (string | number), colors?, skus?, date }`.

- `price` is always the selling price: carts and totals use it. `originalPrice` only exists for display (strikethrough and the "-20%" badge, derived as `round(1 - price / originalPrice)`).
- **Colours, sizes and stock.** `colors: [{ name, hex: '#rrggbb', images? }]` (max 12; `images` replace the product photos on the product page for that colour) and `skus: [{ color?, size, stock (int ≥ 0) }]` (max 200) form the stock table. Rules (`400` otherwise): colours need at least one size; every sku names one of the colours (and none when there are no colours); each colour/size pair appears once; every colour has a sku. Without `skus` a product behaves as before: one `size`, no stock tracking. `colors` and `skus` can be patched like any field; send `[]` for both (plus a `size`) to remove the stock table. The rules are checked against the merged product on `PATCH`.
- `rating` and `sold` are admin-editable placeholders until a reviews service and an order service can compute them. `sold` is `0` for legacy products. Documents created before these fields existed simply omit them.

## cart-service (user id always from the JWT)

| Method & path | Body | Notes |
|---|---|---|
| `GET /cart` | | `{ items: [{ product, quantity, color?, size?, stock }], totalQuantity, subtotal }`; prices from product-service; lines whose product, colour or size no longer exists are pruned. `stock` is the units available for that line (`null` when the product has no stock table) and can be below `quantity` if stock dropped after adding |
| `POST /cart/items` | `{ productId, color?, size?, quantity = 1 }` | adds to the existing quantity, `404` unknown product. Products with a stock table need `size` (and `color` when they have colours), others must omit both (`400`). Past the stock: `409 out_of_stock` with `details.available` |
| `PATCH /cart/items/:productId?color=&size=` | `{ quantity 0–99 }` | sets the quantity of that line; `0` removes. `409 out_of_stock` above the stock |
| `DELETE /cart/items/:productId?color=&size=` | | removes that line, returns the cart |
| `POST /cart/merge` | `{ items: [{ productId, color?, size?, quantity }] }` | sums with the server cart (cap 99 and the stock), ignores unknown products, colours and sizes |
| `DELETE /cart` | | `204` |

Cart lines are identified by product id, colour and size, so two sizes of one product are two lines. Matching is case-insensitive and the stored spelling is the product's. Stock is checked when adding or changing a line, not reserved; it is reserved by order-service at checkout. Product-service unavailable → `502`.

## order-service (user id always from the JWT; Stripe test mode)

| Endpoint | Body | Notes |
|---|---|---|
| `POST /orders` | `{ shipping: { fullName, line1, line2?, city, postalCode, country } }` | Turns the bag into a `pending` order (prices and stock read from the services, never from the request), reserves the stock and opens a Stripe Checkout Session. `201 { order, checkoutUrl }`: send the browser to `checkoutUrl`. `503 payments_not_configured` without a Stripe key (nothing reserved), `400` empty bag or bad address, `409 out_of_stock` |
| `GET /orders?all=&page=&limit=` | | Your orders, newest first. `all=true` is admin only (`403` otherwise) |
| `GET /orders/:id` | | Owner or admin. Someone else's order is `404` |
| `POST /orders/:id/confirm` | none | Back from Stripe: asks Stripe whether the session was paid. Paid → `paid`, units counted as sold, bag emptied. Expired → `cancelled`, stock released. Idempotent |
| `POST /orders/:id/cancel` | none | Releases the reserved stock, closes the Stripe session, keeps the bag. If it was actually paid, returns the paid order; a paid order cannot be cancelled (`409`) |

Order statuses: `pending` (payment open, stock reserved), `paid`, `cancelled`. Amounts are integer euro cents; `totalCents = subtotalCents + vatCents` and is exactly what Stripe charges. Lines are snapshots (name, image, colour, size, unit price) so history survives product edits and deletions. The Stripe session id is never returned.

## Health (every service, not routed publicly except through the service path prefixes)

`GET /healthz` process is up · `GET /readyz` dependencies reachable (`503` otherwise).

## Internal (not routed by the gateway)

All need the header `x-internal-api-key` (the shared `INTERNAL_API_KEY`). Traefik does not route `/internal/*`, so they are only reachable inside the Docker network.

- notification-service `POST /internal/email` `{ to, subject, html, text? }`
- product-service `POST /internal/stock/reserve | release | sold` `{ items: [{ productId, color?, size?, quantity }] }` → `204`. `reserve` decrements stock atomically per line and is all-or-nothing (lines already taken are given back if a later one fails; `409 out_of_stock`). `release` gives stock back. `sold` adds to the product's `sold` counter. Used by order-service.
