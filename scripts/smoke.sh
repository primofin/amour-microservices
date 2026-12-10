#!/usr/bin/env bash
# End-to-end check through the gateway. Usage: scripts/smoke.sh [base_url]   (needs curl + jq)
# Reads ADMIN_SEED_* and MAILPIT_URL from the environment / .env.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
BASE="${1:-http://localhost:8080}"
MAILPIT="${MAILPIT_URL:-http://localhost:8025}"
API="$BASE/api/v1"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0
ok()   { pass=$((pass+1)); echo "  ok  $1"; }
fail() { echo "FAIL  $1"; exit 1; }
expect() { # name expected actual
  [ "$2" = "$3" ] && ok "$1" || fail "$1 (expected $2, got $3)"
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
SUFFIX="$(date +%s)$RANDOM"
U="shopper$SUFFIX"; E="shopper$SUFFIX@example.com"; P="a-long-password-1"

echo "== catalog (public)"
list="$(curl -s "$API/products?limit=2")"
expect "list returns paged shape" "true" "$(echo "$list" | jq '(.items|length)==2 and .total>=2 and .page==1 and .limit==2')"
PID1="$(echo "$list" | jq -r '.items[0]._id')"; PID2="$(echo "$list" | jq -r '.items[1]._id')"
expect "text search" "true" "$(curl -s "$API/products?q=dress" | jq '.total>=1')"
expect "category filter" "true" "$(curl -s "$API/products?category=men" | jq '.items|all(.category=="men")')"
expect "ids filter" "2" "$(curl -s "$API/products?ids=$PID1,$PID2" | jq '.items|length')"
expect "unknown product 404" "404" "$(code "$API/products/000000000000000000000000")"

echo "== auth + security"
reg="$(curl -s -c "$TMP/u.jar" -X POST "$API/auth/register" -H 'content-type: application/json' \
  -d "{\"username\":\"$U\",\"email\":\"$E\",\"password\":\"$P\",\"isAdmin\":true,\"isBan\":true}")"
expect "register ignores isAdmin/isBan" "false/false" "$(echo "$reg" | jq -r '"\(.user.isAdmin)/\(.user.isBan)"')"
expect "register hides password" "false" "$(echo "$reg" | jq 'tostring|test("password")')"
UID1="$(echo "$reg" | jq -r '.user._id')"
LOGIN_BODY="{\"identifier\":\"$U\",\"password\":\"$P\"}"
headers="$(curl -si -X POST "$API/auth/login" -H 'content-type: application/json' -d "$LOGIN_BODY")"
expect "cookie is HttpOnly + SameSite=Lax" "1" "$(echo "$headers" | grep -ci 'set-cookie: access_token=.*HttpOnly.*SameSite=Lax' || true)"
expect "me with cookie" "$U" "$(curl -s -b "$TMP/u.jar" "$API/auth/me" | jq -r '.user.username')"
expect "me without cookie 401" "401" "$(code "$API/auth/me")"
BAD_BODY="{\"identifier\":\"$U\",\"password\":\"nope\"}"
expect "bad login 401" "401" "$(code -X POST "$API/auth/login" -H 'content-type: application/json' -d "$BAD_BODY")"
expect "own profile" "200" "$(code -b "$TMP/u.jar" "$API/users/$UID1")"
expect "someone else's profile 403" "403" "$(code -b "$TMP/u.jar" "$API/users/000000000000000000000001")"
expect "anonymous profile 401" "401" "$(code "$API/users/$UID1")"

echo "== admin-only catalog writes"
NEW='{"name":"Smoke test coat","price":12.5,"images":["https://img/x.jpg"],"category":"women","size":"M"}'
expect "anonymous create 401" "401" "$(code -X POST "$API/products" -H 'content-type: application/json' -d "$NEW")"
expect "non-admin create 403" "403" "$(code -b "$TMP/u.jar" -X POST "$API/products" -H 'content-type: application/json' -d "$NEW")"
curl -s -c "$TMP/a.jar" -o /dev/null -X POST "$API/auth/login" -H 'content-type: application/json' \
  -d "{\"identifier\":\"$ADMIN_SEED_EMAIL\",\"password\":\"$ADMIN_SEED_PASSWORD\"}"
created="$(curl -s -b "$TMP/a.jar" -X POST "$API/products" -H 'content-type: application/json' -d "$NEW")"
NEWID="$(echo "$created" | jq -r '._id')"
[ "$NEWID" != "null" ] && ok "admin create" || fail "admin create: $created"
expect "admin patch" "0" "$(curl -s -b "$TMP/a.jar" -X PATCH "$API/products/$NEWID" -H 'content-type: application/json' -d '{"price":0}' | jq '.price')"
expect "admin delete 204" "204" "$(code -b "$TMP/a.jar" -X DELETE "$API/products/$NEWID")"

echo "== cart (through user JWT)"
expect "cart needs auth" "401" "$(code "$API/cart")"
# first colour/size that is in stock (empty for products without a stock table)
pick() { curl -s "$API/products/$1" | jq -c '(.skus // []) | map(select(.stock>=5)) | (.[0] // {}) | {color,size} | with_entries(select(.value!=null))'; }
qs() { echo "$1" | jq -r 'to_entries|map(.key+"="+(.value|@uri))|join("&")'; }
V1="$(pick "$PID1")"; V2="$(pick "$PID2")"
curl -s -b "$TMP/u.jar" -o /dev/null -X POST "$API/cart/items" -H 'content-type: application/json' \
  -d "$(jq -nc --arg id "$PID1" --argjson v "$V1" '{productId:$id,quantity:2}+$v')"
MERGE_BODY="$(jq -nc --arg a "$PID1" --arg b "$PID2" --argjson v1 "$V1" --argjson v2 "$V2" \
  '{items:[({productId:$a,quantity:1}+$v1),({productId:$b,quantity:2}+$v2)]}')"
merged="$(curl -s -b "$TMP/u.jar" -X POST "$API/cart/merge" -H 'content-type: application/json' -d "$MERGE_BODY")"
expect "merge guest cart" "5" "$(echo "$merged" | jq '.totalQuantity')"
expect "cart populated" "true" "$(curl -s -b "$TMP/u.jar" "$API/cart" | jq '(.items|all(.product.name!=null)) and .subtotal>0')"
expect "set quantity 0 removes" "1" "$(curl -s -b "$TMP/u.jar" -X PATCH "$API/cart/items/$PID1?$(qs "$V1")" -H 'content-type: application/json' -d '{"quantity":0}' | jq '.items|length')"
expect "clear cart" "204" "$(code -b "$TMP/u.jar" -X DELETE "$API/cart")"

echo "== colours, sizes and stock"
withsku="$(curl -s "$API/products?limit=100" | jq -r '[.items[]|select((.skus // [])|length>0)][0]._id')"
[ "$withsku" != "null" ] || fail "no seeded product has a stock table (run the seed)"
sku="$(curl -s "$API/products/$withsku" | jq -c '[.skus[]|select(.stock>0)][0]')"
stock="$(echo "$sku" | jq '.stock')"
vq="$(echo "$sku" | jq -c '{color,size} | with_entries(select(.value!=null))')"
body() { jq -nc --arg id "$withsku" --argjson v "$vq" --argjson q "$1" '{productId:$id,quantity:$q}+$v'; }
post() { curl -s -b "$TMP/u.jar" -o /dev/null -w '%{http_code}' -X POST "$API/cart/items" -H 'content-type: application/json' -d "$1"; }
expect "product page lists colours and stock" "true" "$(curl -s "$API/products/$withsku" | jq '(.skus|length)>0 and all(.skus[]; .stock>=0)')"
expect "adding without a size is refused" "400" "$(post "$(jq -nc --arg id "$withsku" '{productId:$id,quantity:1}')")"
expect "adding a variant in stock works" "201" "$(post "$(body 1)")"
expect "adding past the stock is refused" "409" "$(post "$(body "$((stock + 1))")")"
expect "409 explains how many are left" "out_of_stock" "$(curl -s -b "$TMP/u.jar" -X POST "$API/cart/items" -H 'content-type: application/json' -d "$(body "$((stock + 1))")" | jq -r '.error.code')"
expect "cart line carries its stock" "true" "$(curl -s -b "$TMP/u.jar" "$API/cart" | jq --argjson s "$stock" '.items[0].stock==$s')"
curl -s -b "$TMP/u.jar" -o /dev/null -X DELETE "$API/cart"

echo "== orders and payment"
SHIP='{"shipping":{"fullName":"Smoke Tester","line1":"1 Test Street","city":"Helsinki","postalCode":"00100","country":"fi"}}'
stock_now() { curl -s "$API/products/$withsku" | jq --argjson v "$vq" '[.skus[]|select(.size==$v.size and (.color==$v.color or ($v.color==null)))][0].stock'; }
expect "orders need a session" "401" "$(code "$API/orders")"
expect "checkout needs a session" "401" "$(code -X POST "$API/orders" -H 'content-type: application/json' -d "$SHIP")"
expect "stock endpoints are not exposed" "404" "$(code -X POST "$BASE/internal/stock/reserve" -H 'content-type: application/json' -d '{}')"
expect "own order list starts empty" "0" "$(curl -s -b "$TMP/u.jar" "$API/orders" | jq '.total')"
expect "added to bag for checkout" "201" "$(post "$(body 1)")"
expect "bad address is refused" "400" "$(code -b "$TMP/u.jar" -X POST "$API/orders" -H 'content-type: application/json' -d '{"shipping":{"fullName":"x"}}')"
before="$(stock_now)"
placed="$(curl -s -b "$TMP/u.jar" -w '\n%{http_code}' -X POST "$API/orders" -H 'content-type: application/json' -d "$SHIP")"
status="$(echo "$placed" | tail -1)"; payload="$(echo "$placed" | sed '$d')"
if [ "$status" = "503" ]; then
  ok "checkout answers 503 while no Stripe key is set"
  expect "503 names the reason" "payments_not_configured" "$(echo "$payload" | jq -r '.error.code')"
  expect "nothing was reserved" "$before" "$(stock_now)"
  expect "bag is kept" "true" "$(curl -s -b "$TMP/u.jar" "$API/cart" | jq '.totalQuantity>=1')"
else
  expect "checkout with a Stripe key answers 201" "201" "$status"
  oid="$(echo "$payload" | jq -r '.order._id')"
  expect "order is pending, in cents" "pending" "$(echo "$payload" | jq -r '.order.status')"
  expect "payment page url returned" "true" "$(echo "$payload" | jq '.checkoutUrl|startswith("https://checkout.stripe.com/")')"
  expect "stripe session id is not leaked" "false" "$(echo "$payload" | jq '.order|has("stripeSessionId")')"
  expect "stock is reserved" "$((before - 1))" "$(stock_now)"
  expect "unpaid order is not marked paid" "pending" "$(curl -s -b "$TMP/u.jar" -X POST "$API/orders/$oid/confirm" | jq -r '.status')"
  expect "cancel releases the stock" "cancelled" "$(curl -s -b "$TMP/u.jar" -X POST "$API/orders/$oid/cancel" | jq -r '.status')"
  expect "stock is back" "$before" "$(stock_now)"
fi
curl -s -b "$TMP/u.jar" -o /dev/null -X DELETE "$API/cart"

echo "== password reset (via Mailpit)"
a="$(curl -s -X POST "$API/auth/forgot-password" -H 'content-type: application/json' -d "{\"email\":\"$E\"}")"
b="$(curl -s -X POST "$API/auth/forgot-password" -H 'content-type: application/json' -d '{"email":"ghost@example.com"}')"
expect "same message for unknown email" "$a" "$b"
sleep 1
msg="$(curl -s "$MAILPIT/api/v1/search?query=to:$E" | jq -r '.messages[0].ID')"
TOKEN="$(curl -s "$MAILPIT/api/v1/message/$msg" | jq -r '.HTML' | grep -o 'reset-password/[A-Za-z0-9._-]*' | head -1 | cut -d/ -f2)"
[ -n "$TOKEN" ] && ok "reset email delivered" || fail "no reset token found in email"
LOGINTOKEN="$(grep access_token "$TMP/u.jar" | awk '{print $7}')"
expect "login token rejected as reset token" "400" "$(code -X POST "$API/auth/reset-password/$LOGINTOKEN" -H 'content-type: application/json' -d '{"password":"hijack-password-1"}')"
expect "reset works" "200" "$(code -X POST "$API/auth/reset-password/$TOKEN" -H 'content-type: application/json' -d '{"password":"brand-new-password-1"}')"
expect "reset token is single use" "400" "$(code -X POST "$API/auth/reset-password/$TOKEN" -H 'content-type: application/json' -d '{"password":"another-password-1"}')"
NEW_BODY="{\"identifier\":\"$E\",\"password\":\"brand-new-password-1\"}"
expect "login with new password" "200" "$(code -X POST "$API/auth/login" -H 'content-type: application/json' -d "$NEW_BODY")"

echo "== gateway"
expect "internal email endpoint is not exposed" "404" "$(code -X POST "$BASE/internal/email" -H 'content-type: application/json' -d '{}')"
expect "api docs page is served" "200" "$(code "$BASE/api/docs/")"
# the served spec must be valid JSON that describes the live API
if curl -fsS "$BASE/api/docs/openapi.json" | jq -e '.openapi == "3.1.0" and (.paths | length) > 10' >/dev/null; then ok "openapi.json is served and describes the API"; else fail "openapi.json missing or invalid"; fi
echo; echo "smoke: $pass checks passed"
