# product-service

Catalog: list/search/filter, product detail, admin-only create/update/delete. Database: `product_db`.

Layering: routes → service → repository (`MongoProductRepository`; `InMemoryProductRepository` for unit tests).

| Endpoint | Auth |
|---|---|
| `GET /api/v1/products?category=&q=&variant=&ids=&page=&limit=` → `{ items, total, page, limit }` | public |
| `GET /api/v1/products/:id` | public |
| `GET /api/v1/products/:id/reviews?page=&limit=` → `{ items, total, page, limit, count, average, distribution }` | public |
| `PUT /api/v1/products/:id/reviews` `{rating 1-5, comment, authorName}` (creates or replaces your review) | any logged-in user |
| `DELETE /api/v1/products/:id/reviews/:reviewId` | the author or an admin |
| `GET /api/v1/wishlist` → `{ items: Product[], total }` (newest saved first) | logged-in user |
| `PUT /api/v1/wishlist/:productId`, `DELETE /api/v1/wishlist/:productId` (both idempotent, `204`) | logged-in user |
| `POST /api/v1/products`, `PATCH /:id`, `DELETE /:id` | admin JWT (`isAdmin` claim, verified locally) |
| `POST /internal/stock/reserve\|release\|sold` `{items:[{productId,color?,size?,quantity}]}` | internal API key (`x-internal-api-key`), not routed by the gateway; used by order-service. `reserve` is atomic per line and all-or-nothing (`409 out_of_stock`) |
| `GET /healthz`, `GET /readyz` | public |

Reviews live in the `reviews` collection of `product_db`, one per user and product. Every change recomputes `product.rating` as the average (one decimal); when the last review is deleted the rating is left as it was. Deleting a product deletes its reviews. The author is always the JWT user; `authorName` is only the display name typed in the form.

The wishlist is one row per user and product in the `wishlists` collection (max 100 per user, always the JWT user). Traefik routes `/api/v1/wishlist` to this service too. Deleting a product removes it from every wishlist.

`q` uses a MongoDB text index on `name` + `description` (whole-word, stemmed matching).

```
cp .env.example .env
npm run dev -w @amour/product-service
npm run seed -w @amour/product-service   # sample products
npm test -w @amour/product-service       # uses mongodb-memory-server
```
