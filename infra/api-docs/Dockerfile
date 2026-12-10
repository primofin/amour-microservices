# Interactive API docs (Swagger UI) at /api/docs. Build context = repo root:
#   docker build -f infra/api-docs/Dockerfile -t amour-api-docs .
# The UI assets are self-hosted (no CDN) and the container runs as the unprivileged nginx user.
FROM node:24-alpine AS assets
ARG SWAGGER_UI_VERSION=5.36.0
WORKDIR /tmp/ui
RUN npm install --no-save --no-package-lock --ignore-scripts swagger-ui-dist@${SWAGGER_UI_VERSION} \
 && mkdir /out \
 && cd node_modules/swagger-ui-dist \
 && cp swagger-ui.css swagger-ui-bundle.js swagger-ui-standalone-preset.js favicon-16x16.png favicon-32x32.png oauth2-redirect.html /out/

FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY infra/api-docs/default.conf /etc/nginx/conf.d/default.conf
COPY --from=assets /out /usr/share/nginx/html/api/docs
COPY infra/api-docs/index.html infra/api-docs/swagger-initializer.js infra/api-docs/openapi.json /usr/share/nginx/html/api/docs/
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
