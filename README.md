# AMOUR platform

Containerised microservices monorepo (npm workspaces, Node 24 LTS, TypeScript strict, ESM).
See `docs/migration.md` for the map from the legacy MERN app. Architecture and API docs land in later phases.

```
apps/web                   React client
services/*                 user, product, cart, notification services
packages/common            shared auth, errors, logger, env helper, zod schemas
infra/                     traefik, elk, mongo init, nginx
```

## Develop

```
nvm use && npm install
npm run typecheck && npm run lint && npm test
```
