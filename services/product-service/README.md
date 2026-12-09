# product-service

Catalog: list/search/filter, product detail, admin-only create/update/delete. Database: `product_db`.

Layering: routes → service → repository (`MongoProductRepository`; `InMemoryProductRepository` for unit tests).

| Endpoint | Auth |
|---|---|
| `GET /api/v1/products?category=&q=&variant=&ids=&page=&limit=` → `{ items, total, page, limit }` | public |
| `GET /api/v1/products/:id` | public |
| `POST /api/v1/products`, `PATCH /:id`, `DELETE /:id` | admin JWT (`isAdmin` claim, verified locally) |
| `GET /healthz`, `GET /readyz` | public |

`q` uses a MongoDB text index on `name` + `description` (whole-word, stemmed matching).

```
cp .env.example .env
npm run dev -w @amour/product-service
npm run seed -w @amour/product-service   # sample products
npm test -w @amour/product-service       # uses mongodb-memory-server
```
