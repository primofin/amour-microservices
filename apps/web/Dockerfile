# Build context = repo root:  docker build -f apps/web/Dockerfile -t amour-web .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/common ./packages/common
COPY apps/web ./apps/web
ARG VITE_VAT_RATE
ENV VITE_VAT_RATE=${VITE_VAT_RATE}
RUN npm ci --include-workspace-root --workspace=@amour/common --workspace=@amour/web \
 && npm run build -w @amour/common \
 && npm run build -w @amour/web

FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
