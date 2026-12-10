# Migration map: legacy MERN app → AMOUR platform

Legacy sources (read-only, in `legacy/`):
- `legacy/client` = primofin/ecommerce-app-client
- `legacy/server` = primofin/ecommerce-app-server

Status: **implemented.** Every route and page below is built in the new structure; see `docs/architecture.md` and `docs/api.md`. Notes: the legacy carousel's hot-linked retail images no longer load (403/451/404) and were replaced by placeholders (`apps/web/src/lib/config.ts`); the cart VAT multiplier stays at the legacy 1% (`VITE_VAT_RATE`) until you decide.

## 1. Server routes (legacy `/api/v1/...`)

| Legacy route | Behaviour / problem | New home |
|---|---|---|
| `POST /auth/register` | Takes `isAdmin`/`isBan` from body (D1); returns hash (D3); sets cookie | user-service `POST /auth/register` (zod, strips unknown keys) |
| `POST /auth/login` | Login is by **username**, not email; 404 vs 400 reveals whether the user exists; returns hash | user-service `POST /auth/login` (identifier = username or email, one generic error) |
| `GET /auth/logout` | State change on GET | user-service `POST /auth/logout` |
| `GET /auth/isAuthenticated` | Returns user + populated cart | user-service `GET /auth/me` (no cart; cart is cart-service) |
| `POST /auth/forgot-password` | 401 + echoes email if unknown; link is a login JWT, host hard-coded `localhost:3001` (D4, D8) | user-service, same response always, purpose-scoped token, link from `PUBLIC_URL` |
| `POST /auth/reset-password/:token` | Any login JWT works; reusable (D4); `res.send(200)` | user-service, token bound to password hash, 15 min |
| `GET /auth/google`, `/google/redirect` | Admin by hard-coded emails (D5); redirect hard-coded (D8); links by email without checking verified | user-service, `ADMIN_EMAILS` env, require `email_verified`, redirect via `PUBLIC_URL` |
| `GET /users/:userId` | No auth (D2) | `GET /users/:id` self or admin |
| `PATCH /users/:userId` | No auth; accepts email w/o uniqueness; falsy values silently ignored | `PATCH /users/:id` self or admin, zod, unique email, cannot touch roles |
| `DELETE /users/:userId` | No auth | `DELETE /users/:id` self or admin |
| `PATCH /users/change-password/:userId` | No auth; 404 shape inconsistent | `PATCH /users/:id/password` (needs old password) |
| `GET /users/itemsInCart/:userId` | No auth; populate | cart-service `GET /cart` |
| `PATCH /users/addToCart/:userId` | Auth-less; `==`/`===` bug (D6) | cart-service `POST /cart/items` |
| `PATCH /users/removeFromCart/:userId` | Auth-less | cart-service `DELETE /cart/items/:productId` |
| `PATCH /users/decreaseProductQuantityFromCart/:userId` | `quantity = 1` assignment (D6) | cart-service `PATCH /cart/items/:productId` (qty, 0 removes) |
| `GET /products` | Loads all, no paging (D7) | product-service `GET /products?…&page&limit` → `{items,total,page,limit}` |
| `GET /products/:id` | OK | product-service `GET /products/:id` |
| `GET /products/findByName/:name` | Exact match; unused by client (client filters in browser) | `?q=` with text index |
| `GET /products/findByCategory/:c` | Dead "not found" check | `?category=` |
| `GET /products/findByVariant/:v` | Unused by client | `?variant=` |
| `POST/PATCH/DELETE /products` | `checkPermission` hits DB for admin; 401 not 403; update drops `images`, ignores `price: 0` | admin-only via JWT `isAdmin`; PATCH is a real partial update |
| `PATCH /products/order/:id`, `/unorder/:id` | Auth-less; belongs to future orders | **dropped** (future order-service) |
| `/movies/*`, `squareNumber`, pug/sass, fbgraph, lusca, request, bluebird, passport-facebook/jwt/local(-mongoose), express-flash, `async`, `lodash` | Template leftovers | **dropped** |
| `GET /` ("welcome") | | `/healthz`, `/readyz` per service |

Models: `User` (keeps legacy fields: username, firstName, lastName, email, password, avatar, google{id,name}, isAdmin, isBan, date; `resetPasswordToken` and `itemsInCart` leave the model) → user_db `users`. `Product` (name, price, images, description, category, variants, size(Mixed), date; `orderBy` dropped) → product_db `products`. New: cart_db `carts` `{userId, items:[{productId, quantity}], updatedAt}`.

## 2. Client pages and routes

| Legacy route | Page / behaviour | New (React Router, Vite) |
|---|---|---|
| `/` , `/newin`, `/women`, `/men`, `/kids` | Home: carousel + product grid; filter by category; header search (client-side filter of all products) | `HomePage`, same URLs; grid uses `GET /products?category=&q=&page=`; search server-side; native `<title>` |
| `/auth` | Login/Register toggle, Google button | `AuthPage` (React Hook Form + Zod) |
| `/auth/forgot-password` | Request reset email | same |
| `/auth/reset-password/:token` | Set new password | same |
| `/checkout/cart` | Cart (guest = localStorage of whole Product objects; user = server) | `CartPage`; guest store holds `{productId, quantity}` only, hydrated via `GET /products?ids=` |
| `/products/:productId` | Product detail; admin update/delete links | same; fetch by id (no more "fetch all then find") |
| `/products/update/:productId` | Admin edit | same, admin-guarded |
| `/admin/addnewproduct` | Admin create | same, admin-guarded |
| `/user/:userId` | Profile: edit data, change password (hidden for Google users), nav | `/user/:id` (or `/account`), same sections |
| `*` | 404 | `NotFoundPage` |
| Header | Logo, nav, search, account link, cart badge, mobile menu | same; badge = total quantity |
| Footer, EmptyCart, CheckoutSidebar, CartItem | | ported, SCSS kept |
| "my orders", "Go to checkout" | Dead `#` links | **implemented**: `/orders` and `/checkout` (Stripe test mode, order-service) |
| "my returns / invoice data / ABOUT US" | Dead `#` links | stay as placeholders |

Removed from client: redux, react-redux, redux-thunk, redux-saga, MUI, react-helmet, react-alice-carousel, formik, yup, axios, CRA/react-scripts, serviceWorker, `serve`. Replaced by Vite, TanStack Query, Zustand, RHF+Zod, typed `fetch` wrapper, CSS scroll-snap carousel.

## 3. Defect audit

Confirmed from the code (D1–D10 from the brief):

| # | Status | Evidence |
|---|---|---|
| D1 | Confirmed | `controllers/user.ts` `postRegisterUser` destructures `isBan, isAdmin` from `req.body` into `new User` |
| D2 | Confirmed | `routers/user.ts` has no `verifyToken` on any route |
| D3 | Confirmed | `res.json(response)` / `res.json(user)` on register/login |
| D4 | Confirmed | `userPassword.ts` signs `{userId}` with `JWT_SECRET`, the same secret/claim as login; no single-use |
| D5 | Confirmed | `config/passport.ts` `personalEmails` |
| D6 | Confirmed | `else if ((itemAdded.quantity = 1))`; `item.product === product._id` compares ObjectId vs string/ObjectId by reference, so `findIndex` returns `-1` and `splice(-1, 1)` **removes the last item** (worse than the brief says; `addProductToCart` has the same flaw) |
| D7 | Confirmed | `findAll` unbounded; `find()` returns `[]`, never falsy |
| D8 | Confirmed | Heroku URLs in `api/*.ts`, `Header`, `LoginForm`; CORS list in `app.ts`; redirects in `authByGoogle`; reset link host in `recover` |
| D9 | Confirmed | `default: Date.now()` in both models |
| D10 | Confirmed | `dispatch(fetchProducts())` in render in `pages/Product` and `UpdateProduct`; every `api/*` helper `return error`; 32 `alert(`/`console.log` |

Additional defects found (new, all addressed by the new design):

| # | Defect | Fix |
|---|---|---|
| D11 | Account enumeration: login returns 404 "Username is not exist" vs 400 "Password is incorrect"; forgot-password returns 401 and echoes the submitted email | One generic login error; same forgot-password response |
| D12 | `legacy/server/.env.example` contains what look like real Facebook app id/secret values | Not copied. **You should rotate that Facebook app secret** if it is real |
| D13 | Cookie lives 24 h but the JWT inside expires in 1 h; `sameSite: true` | Cookie `maxAge` = token TTL; SameSite=Lax |
| D14 | `checkPermission` is an async middleware in Express 4 (a throw/missing user hangs the request); returns 401 for "forbidden"; `verifyToken` returns 400 for a bad token | Express 5 async handling; 401 vs 403 used correctly |
| D15 | Error handler does `res.status(error.statusCode)`; plain `Error`s (e.g. in `resetPassword`) have none, so the handler itself throws | Central handler with a safe 500 fallback |
| D16 | `express-session` + `saveUninitialized: true` writes a Mongo session for every anonymous visitor; sessions are only needed for the OAuth handshake | No sessions; Google flow uses a signed `state` |
| D17 | Google sign-in links to an existing local account by email without checking `email_verified` | Require verified email |
| D18 | Deleting a product only removes it from the *admin's* cart; other carts keep dangling refs, populate returns `null` and `CartItem` crashes on `cartItem.product.images` | Cart-service tolerates/prunes missing products |
| D19 | Guest cart stores full Product snapshots in localStorage (stale prices, deleted products); totals computed client-side | Store ids + quantities, price server-side/at hydrate |
| D20 | Validation mismatch: client min password/username 8, server 6; no server-side validation of product input | One Zod schema in `packages/common`, used by both |
| D21 | `UserService.update` / `ProductService.update` skip falsy values (cannot clear a field, `price: 0`); product update ignores `images` | Real partial updates |
| D22 | Cart header "QTY" counts lines not quantities; VAT is `* 1.01` (1%?) | Count quantities; **needs your decision on VAT** (see plan) |
| D23 | Admin "delete product" does an unawaited chain of dispatches then navigates | Mutation + cache invalidation |
| D24 | Search fetches the entire catalogue and filters in the browser | Server text search |
| D25 | Carousel images hot-link third-party retail sites (mango, reserved) | Replaced by placeholder hero slides in `apps/web/src/lib/config.ts` |

## 4. Restoring the old data (documented only, no script)

1. `mongodump --uri "<heroku mongo uri>" --out dump/`
2. Restore each collection into its service database:
   `mongorestore --nsFrom '<olddb>.users' --nsTo 'user_db.users' dump/` and `... 'product_db.products'`.
3. Lowercase all emails (`db.users.updateMany({}, [{$set:{email:{$toLower:"$email"}}}])`); the new service looks users up by lowercased email. Field names are unchanged, so no transform is required for login (bcrypt `$2b$` hashes work with bcryptjs). `users.itemsInCart`, `users.resetPasswordToken` and `products.orderBy` become unused fields; drop with `$unset` if wanted. Carts are **not** migrated (they are short-lived); users start with empty server carts.
4. Existing admins: put their emails in `ADMIN_EMAILS` and run `npm run seed:admins`; the `isAdmin` flag in restored data is honoured as-is.
5. Indexes (text index on products, unique indexes on users) are created by the services on first start; if restored duplicates exist the unique-index build will fail loudly, and the doc will list the query to find them.

## 5. Storefront redesign (marketplace look)

After the migration the storefront was restyled to a marketplace layout and products gained three optional fields: `originalPrice` (discount display), `rating` and `sold`. They are additive: restored legacy documents keep working (no discount, no rating, `sold` reads as 0), so the restore steps above are unchanged. `rating` and `sold` are admin-entered (order-service adds each paid order's units to `sold`; `rating` still waits for a reviews service). A new `sort` query (`newest`, `sold`, `priceAsc`, `priceDesc`) powers the sort tabs.
