# web

React 19 + Vite + TypeScript SPA. React Router, TanStack Query (all server state), Zustand (guest cart persisted to `localStorage`, UI state), React Hook Form + Zod (schemas shared with the backend via `@amour/common/schemas`). The UI follows a marketplace layout (orange brand, sticky search header, banner, category shortcuts, dense product grid with discount badges, ratings and sold counts, sort tabs, sticky checkout bar). Design tokens live in `src/styles/abstracts/_variables.scss`; the AMOUR name and logo text are kept. Styles use `@use` with no Sass deprecation warnings.

- Guest cart stores only `{ productId, quantity }`; the cart page hydrates it with `GET /products?ids=`. After login/registration/Google sign-in `CartSync` merges it via `POST /cart/merge` and clears the local copy (kept if the request fails). The legacy `itemsInCartLocal` format is migrated automatically.
- All API calls go through `src/api/http.ts`, a typed `fetch` wrapper that throws `ApiError` on any non-2xx or network failure.
- Admin pages are code-split and guarded in the UI (`RequireAuth admin`); the services enforce the real rules.

```
cp .env.example .env              # optional (API_PROXY_TARGET, VITE_VAT_RATE)
npm run dev -w @amour/web         # http://localhost:5173, proxies /api to the gateway
npm test -w @amour/web            # Vitest + Testing Library
E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run e2e -w @amour/web   # Playwright against http://localhost:8080
```

`VITE_VAT_RATE` (build time) is the tax added to the cart total; the legacy app used 0.01 and that remains the default until you decide.
