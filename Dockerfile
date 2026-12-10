# One Dockerfile for all backend services (build context = repo root).
#   docker build --target runtime --build-arg SERVICE=product-service .
#   docker build --target dev .            (shared hot-reload image, all workspaces)
FROM node:24-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false

# ---- dev: every workspace's dependencies, source is bind-mounted by docker-compose.override.yml
FROM base AS dev
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY services ./services
COPY apps ./apps
RUN npm ci --include-workspace-root --workspace=@amour/common --workspace=@amour/user-service --workspace=@amour/product-service \
    --workspace=@amour/cart-service --workspace=@amour/order-service --workspace=@amour/notification-service --workspace=@amour/web
ENV NODE_ENV=development
RUN chown -R node:node /app
USER node
HEALTHCHECK --interval=15s --timeout=3s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/healthz >/dev/null || exit 1
CMD ["sh", "-c", "npm run build -w @amour/common && npm run dev -w @amour/${SERVICE}"]

# ---- build: compile @amour/common and the chosen service
FROM base AS build
ARG SERVICE
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/common ./packages/common
COPY services/${SERVICE} ./services/${SERVICE}
RUN npm ci --include-workspace-root --workspace=@amour/common --workspace=@amour/${SERVICE} \
 && npm run build -w @amour/common \
 && npm run build -w @amour/${SERVICE}

# ---- production dependencies only
FROM base AS prod-deps
ARG SERVICE
COPY package.json package-lock.json ./
COPY packages/common/package.json ./packages/common/package.json
COPY services/${SERVICE}/package.json ./services/${SERVICE}/package.json
RUN npm ci --omit=dev --workspace=@amour/common --workspace=@amour/${SERVICE}

# ---- runtime: small, non-root, with a healthcheck
FROM base AS runtime
ARG SERVICE
ENV NODE_ENV=production SERVICE_DIR=services/${SERVICE} PORT=3000
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
COPY --from=build /app/packages/common/package.json ./packages/common/package.json
COPY --from=build /app/packages/common/dist ./packages/common/dist
COPY --from=build /app/services/${SERVICE}/package.json ./services/${SERVICE}/package.json
COPY --from=build /app/services/${SERVICE}/dist ./services/${SERVICE}/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:${PORT}/healthz >/dev/null || exit 1
CMD ["sh", "-c", "exec node ${SERVICE_DIR}/dist/server.js"]
