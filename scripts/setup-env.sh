#!/usr/bin/env sh
# Creates .env from .env.example with freshly generated secrets. Safe to re-run: never overwrites.
set -eu
cd "$(dirname "$0")/.."
if [ -f .env ]; then echo ".env already exists, leaving it alone"; exit 0; fi
gen() { openssl rand -hex 24; }
cp .env.example .env
for key in JWT_SECRET INTERNAL_API_KEY MONGO_ROOT_PASSWORD MONGO_USER_SERVICE_PASSWORD \
           MONGO_PRODUCT_SERVICE_PASSWORD MONGO_CART_SERVICE_PASSWORD MONGO_ORDER_SERVICE_PASSWORD ADMIN_SEED_PASSWORD; do
  value="$(gen)"
  sed -i.bak "s|^${key}=.*|${key}=${value}|" .env
done
rm -f .env.bak
echo "Created .env"
echo "Seed admin: $(grep '^ADMIN_SEED_EMAIL=' .env | cut -d= -f2) / $(grep '^ADMIN_SEED_PASSWORD=' .env | cut -d= -f2)"
