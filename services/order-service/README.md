# order-service

Checkout and order history. Database: `order_db` (`orders`). Payments use **Stripe Checkout in test mode** (hosted payment page, no card data on our side).

The user id **always comes from the JWT**. Prices and stock are read from cart-service and product-service on every checkout, never from the request body.

| Endpoint | Notes |
|---|---|
| `POST /api/v1/orders` `{shipping}` | creates a `pending` order, reserves stock, opens a Stripe session → `201 { order, checkoutUrl }`. `503 payments_not_configured` without a key, `409 out_of_stock` |
| `GET /api/v1/orders?all=&page=&limit=` | your orders; `all=true` for admins |
| `GET /api/v1/orders/:id` | owner or admin, others get `404` |
| `POST /api/v1/orders/:id/confirm` | verifies the Stripe session, marks the order paid once, counts units as sold, empties the bag |
| `POST /api/v1/orders/:id/cancel` | releases stock, closes the session, keeps the bag |

Layering: routes → `OrderService` → `OrderRepository` (`MongoOrderRepository`; in-memory for unit tests). The collaborators are interfaces so tests run without Stripe or other services: `PaymentProvider` (`StripePaymentProvider`, `DisabledPaymentProvider`), `CartClient`, `StockClient`.

| Env | |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…`. Empty: checkout is disabled (503), the rest works |
| `PUBLIC_URL` | where Stripe sends the shopper back (`/checkout/success`, `/checkout/cancel`) |
| `VAT_RATE` | added on top of product prices (compose passes `VITE_VAT_RATE`, keep both in sync) |
| `CART_SERVICE_URL`, `PRODUCT_SERVICE_URL`, `INTERNAL_API_KEY` | service-to-service calls |

Status changes are compare-and-set (`pending → paid | cancelled`), so confirming or cancelling twice is harmless. Abandoned checkouts are settled lazily (when orders are listed or a new checkout starts), after the Stripe session has expired. No webhook: see `docs/architecture.md`.
