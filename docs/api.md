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
| `POST /products` | admin | `{ name, price ≥ 0, originalPrice?, rating? (0–5), sold? (int ≥ 0), images[≥1], description?, category, variants?, size }` → `201 product`. `originalPrice` must be greater than `price` (`400` otherwise) |
| `PATCH /products/:id` | admin | any subset of the create fields (`price: 0` is valid). `originalPrice: null` removes the discount. The discount rule is checked against the stored price when only one side changes (`400`) |
| `DELETE /products/:id` | admin | `204` |

`product`: `{ _id, name, price, originalPrice?, rating?, sold, images[], description?, category, variants?, size (string | number), date }`.

- `price` is always the selling price: carts and totals use it. `originalPrice` only exists for display (strikethrough and the "-20%" badge, derived as `round(1 - price / originalPrice)`).
- `rating` and `sold` are admin-editable placeholders until a reviews service and an order service can compute them. `sold` is `0` for legacy products. Documents created before these fields existed simply omit them.

## cart-service (user id always from the JWT)

| Method & path | Body | Notes |
|---|---|---|
| `GET /cart` | | `{ items: [{ product, quantity }], totalQuantity, subtotal }`; prices from product-service; deleted products are pruned |
| `POST /cart/items` | `{ productId, quantity = 1 }` | adds to the existing quantity, `404` unknown product |
| `PATCH /cart/items/:productId` | `{ quantity 0–99 }` | sets the quantity; `0` removes |
| `DELETE /cart/items/:productId` | | returns the cart |
| `POST /cart/merge` | `{ items: [{ productId, quantity }] }` | sums with the server cart (cap 99), ignores unknown products |
| `DELETE /cart` | | `204` |

Product-service unavailable → `502`.

## Health (every service, not routed publicly except through the service path prefixes)

`GET /healthz` process is up · `GET /readyz` dependencies reachable (`503` otherwise).

## Internal (not routed by the gateway)

notification-service `POST /internal/email` `{ to, subject, html, text? }` with header `x-internal-api-key`.
