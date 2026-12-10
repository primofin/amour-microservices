# AMOUR platform

Containerised microservices monorepo (npm workspaces, Node 24 LTS, TypeScript strict, ESM): React storefront, user / product / cart / notification services, Traefik gateway, MongoDB (one database per service).

```
apps/web                   React client
services/*                 user, product, cart, notification services (each has a README and .env.example)
packages/common            shared auth, errors, logger, env helper, zod schemas
infra/                     mongo init, nginx, api-docs (Swagger UI + openapi.json), elk (filebeat)
docs/                      architecture.md (diagrams), api.md, migration.md (legacy → new map + restore steps)
```

## Quick start

```
nvm use && npm install
./scripts/setup-env.sh                 # .env with generated secrets, prints the seed admin login
docker compose up -d --build           # everything, with hot reload
docker compose run --rm seed           # admin + sample products
```

App: http://localhost:8080 · **API docs (Swagger UI): http://localhost:8080/api/docs** · Mailpit (dev email): http://localhost:8025 · Traefik dashboard: http://localhost:8081

## Checks

```
npm run lint && npm run typecheck && npm test && npm run build
./scripts/smoke.sh                     # end-to-end API checks through the gateway (stack must be running)
npm run e2e -w @amour/web              # Playwright browser smoke tests
```

CI (`.github/workflows/ci.yml`): lint, per-workspace typecheck + tests (unchanged services skipped), full-stack e2e, then on `main` one image per service to GHCR tagged with the commit SHA. The deploy job is a disabled placeholder.
