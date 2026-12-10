/* global db */
// Runs once, on first start of an empty data volume (mounted into /docker-entrypoint-initdb.d).
// One database and one least-privilege user per service: no service can read another's data.
const dbs = [
  ['user_db', 'user_service', process.env.MONGO_USER_SERVICE_PASSWORD],
  ['product_db', 'product_service', process.env.MONGO_PRODUCT_SERVICE_PASSWORD],
  ['cart_db', 'cart_service', process.env.MONGO_CART_SERVICE_PASSWORD],
  ['order_db', 'order_service', process.env.MONGO_ORDER_SERVICE_PASSWORD],
]
for (const [dbName, user, pwd] of dbs) {
  if (!pwd) throw new Error(`missing password for ${user}`)
  const d = db.getSiblingDB(dbName)
  d.createUser({ user, pwd, roles: [{ role: 'readWrite', db: dbName }] })
}
