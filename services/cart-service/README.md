# cart-service

Per-user server cart, extracted from the legacy user model. Database: `cart_db` (`carts`: `{ userId, items: [{productId, quantity}], updatedAt }`, TTL index deletes carts idle for `CART_TTL_DAYS`).

The user id **always comes from the JWT**, never from the URL or body. Prices and product details are fetched from product-service (`GET /api/v1/products?ids=`, 3 s timeout, one retry) on every read; lines whose product was deleted are pruned.

| Endpoint | Notes |
|---|---|
| `GET /api/v1/cart` | `{ items: [{product, quantity}], totalQuantity, subtotal }` |
| `POST /api/v1/cart/items` `{productId, quantity=1}` | adds to the existing quantity |
| `PATCH /api/v1/cart/items/:productId` `{quantity}` | sets the quantity; `0` removes |
| `DELETE /api/v1/cart/items/:productId` | |
| `POST /api/v1/cart/merge` `{items:[{productId,quantity}]}` | guest cart merge: quantities summed (cap 99), unknown products ignored |
| `DELETE /api/v1/cart` | |

Quantities are capped at 99 per line. Product-service down → `502`.
Known limitation: read-modify-write without optimistic locking (last write wins on concurrent edits of one user's cart).
