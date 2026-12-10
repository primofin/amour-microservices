# @amour/common

Shared by every backend service (and, for `@amour/common/schemas`, the web app). Must be built before dependants are typechecked or tested: `npm run build:common` (the root scripts do this).

- `auth`: `signAccessToken`, `signToken`, `verifyToken` (purpose-checked), `authenticate(secret)`, `requireAdmin`, `requireSelfOrAdmin`, `requireInternalKey`
- `errors`: `AppError`, `badRequest/unauthorized/forbidden/notFound/conflict`, `errorHandler` (never leaks internals), `notFoundHandler`
- `env`: `loadEnv(zodSchema)` fails fast with a readable message
- `logger`: pino JSON logger, request-id propagating `requestLogging`, `logFor(req)`
- `http`: `fetchJson` with timeout and a single retry
- `health`: `/healthz` and `/readyz`
- `schemas`: zod schemas for every request body/query (browser-safe subpath export)
