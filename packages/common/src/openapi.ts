import type { Router } from 'express'
import { z } from 'zod'
import {
  PRODUCT_SORTS,
  addCartItemSchema,
  changePasswordSchema,
  checkoutSchema,
  forgotPasswordSchema,
  loginSchema,
  mergeCartSchema,
  objectId,
  productInputSchema,
  productPatchSchema,
  registerSchema,
  resetPasswordSchema,
  reviewInputSchema,
  setCartItemSchema,
  shippingSchema,
  updateProfileSchema,
} from './schemas.js'

/**
 * OpenAPI 3.1 description of the public gateway API (what Traefik routes under /api/v1).
 *
 * Request bodies are generated from the same Zod schemas the services validate with, so they cannot
 * drift. Paths, responses and examples are written by hand here, and the tests in each service compare
 * this file's operations with that service's real Express routes. `npm run docs:openapi` writes the JSON
 * served by the api-docs container (infra/api-docs/openapi.json).
 */
type Json = Record<string, unknown>

const fromZod = (schema: z.ZodType): Json => {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Json
  delete json.$schema
  // z.email() sits behind a pipe, which the converter reports as a plain string
  const props = json.properties as Record<string, Json> | undefined
  if (props?.email) props.email = { ...props.email, format: 'email' }
  return json
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })
const response = (name: string) => ({ $ref: `#/components/responses/${name}` })
const jsonContent = (schema: Json, example?: unknown) => ({
  'application/json': { schema, ...(example === undefined ? {} : { example }) },
})
const body = (schemaName: string, example?: unknown) => ({
  required: true,
  content: jsonContent(ref(schemaName), example),
})
const okJson = (description: string, schema: Json, headers?: Json) => ({
  description,
  ...(headers ? { headers } : {}),
  content: jsonContent(schema),
})

const ERRORS: Record<number, string> = {
  400: 'ValidationError',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'NotFound',
  409: 'Conflict',
  429: 'TooManyRequests',
  501: 'NotConfigured',
  502: 'BadGateway',
  503: 'PaymentsUnavailable',
}
const errors = (...codes: number[]) =>
  Object.fromEntries(codes.map((c) => [String(c), response(ERRORS[c]!)]))

const SESSION_AUTH = [{ cookieAuth: [] }, { bearerAuth: [] }]
const setCookie = {
  'Set-Cookie': {
    description: 'access_token: httpOnly, SameSite=Lax, 1 hour.',
    schema: { type: 'string' },
  },
}

const lineParams = [
  {
    name: 'color',
    in: 'query',
    description: 'Colour of the line (products with colours).',
    schema: { type: 'string' },
    example: 'Black',
  },
  {
    name: 'size',
    in: 'query',
    description: 'Size of the line (products with a stock table).',
    schema: { type: 'string' },
    example: 'M',
  },
]

const pathId = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: ref('ObjectId'),
})

interface Operation extends Json {
  tags: string[]
  operationId: string
  summary: string
}
const op = (o: Operation): Operation => o

const exampleProduct = {
  name: 'Linen summer dress',
  price: 59.9,
  originalPrice: 79.9,
  rating: 4.8,
  sold: 1240,
  images: ['https://picsum.photos/seed/dress/800/800'],
  description: 'Light linen dress for warm days.',
  category: 'women',
  variants: ['summer', 'linen'],
  colors: [
    { name: 'Sand', hex: '#d8c3a5' },
    { name: 'Black', hex: '#111111' },
  ],
  skus: [
    { color: 'Sand', size: 'S', stock: 8 },
    { color: 'Sand', size: 'M', stock: 3 },
    { color: 'Black', size: 'M', stock: 0 },
  ],
}

const paths: Record<string, Record<string, Operation>> = {
  // ------------------------------------------------------------------ auth
  '/auth/register': {
    post: op({
      tags: ['Auth'],
      operationId: 'registerUser',
      summary: 'Create an account and sign in',
      description:
        'Creates a user and sets the `access_token` cookie. Unknown fields such as `isAdmin` are ignored: admins come only from the server configuration.',
      'x-service': 'user-service',
      requestBody: body('RegisterRequest', {
        username: 'jane_doe',
        email: 'jane@example.com',
        password: 'a-long-password',
      }),
      responses: {
        '201': okJson(
          'Account created, session cookie set.',
          {
            type: 'object',
            required: ['user'],
            properties: { user: ref('User') },
          },
          setCookie,
        ),
        ...errors(400, 409, 429),
      },
    }),
  },
  '/auth/login': {
    post: op({
      tags: ['Auth'],
      operationId: 'loginUser',
      summary: 'Sign in with username or email',
      description:
        'Any bad credential combination returns the same `401`, so accounts cannot be enumerated. Banned users get `403`. After a successful call, **Try it out** works for protected endpoints because the browser keeps the cookie.',
      'x-service': 'user-service',
      requestBody: body('LoginRequest', {
        identifier: 'jane@example.com',
        password: 'a-long-password',
      }),
      responses: {
        '200': okJson(
          'Signed in, session cookie set.',
          { type: 'object', required: ['user'], properties: { user: ref('User') } },
          setCookie,
        ),
        ...errors(400, 401, 403, 429),
      },
    }),
  },
  '/auth/logout': {
    post: op({
      tags: ['Auth'],
      operationId: 'logoutUser',
      summary: 'Sign out (clears the cookie)',
      'x-service': 'user-service',
      responses: { '204': { description: 'Cookie cleared.' } },
    }),
  },
  '/auth/me': {
    get: op({
      tags: ['Auth'],
      operationId: 'getCurrentUser',
      summary: 'The signed-in user',
      'x-service': 'user-service',
      security: SESSION_AUTH,
      responses: {
        '200': okJson('The current user.', {
          type: 'object',
          required: ['user'],
          properties: { user: ref('User') },
        }),
        ...errors(401),
      },
    }),
  },
  '/auth/forgot-password': {
    post: op({
      tags: ['Auth'],
      operationId: 'forgotPassword',
      summary: 'Email a password-reset link',
      description:
        'Always answers `200` with the same message, whether or not the address belongs to an account. In development the email lands in Mailpit (http://localhost:8025).',
      'x-service': 'user-service',
      requestBody: body('ForgotPasswordRequest', { email: 'jane@example.com' }),
      responses: {
        '200': okJson('Generic confirmation.', ref('Message')),
        ...errors(400, 429),
      },
    }),
  },
  '/auth/reset-password/{token}': {
    post: op({
      tags: ['Auth'],
      operationId: 'resetPassword',
      summary: 'Set a new password with the emailed token',
      description:
        'The token is valid for 15 minutes and works once: it is signed with the current password hash, so it stops working after the password changes.',
      'x-service': 'user-service',
      parameters: [
        {
          name: 'token',
          in: 'path',
          required: true,
          description: 'Token from the reset email link.',
          schema: { type: 'string' },
        },
      ],
      requestBody: body('ResetPasswordRequest'),
      responses: {
        '200': okJson('Password updated.', ref('Message')),
        '400': response('ValidationError'),
        ...errors(429),
      },
    }),
  },
  '/auth/google': {
    get: op({
      tags: ['Auth'],
      operationId: 'startGoogleSignIn',
      summary: 'Start Google sign-in (OAuth redirect)',
      description:
        'Redirects the browser to Google. Open it in a browser tab: Swagger UI cannot follow the redirect.',
      'x-service': 'user-service',
      responses: {
        '302': { description: 'Redirect to Google.' },
        ...errors(429, 501),
      },
    }),
  },
  '/auth/google/redirect': {
    get: op({
      tags: ['Auth'],
      operationId: 'finishGoogleSignIn',
      summary: 'Google OAuth callback',
      description:
        'Called by Google. Verifies the `state` cookie, signs the user in and redirects to the app. Admin rights are granted only for addresses listed in `ADMIN_EMAILS` that Google reports as verified.',
      'x-service': 'user-service',
      parameters: [
        { name: 'code', in: 'query', schema: { type: 'string' } },
        { name: 'state', in: 'query', schema: { type: 'string' } },
      ],
      responses: {
        '302': { description: 'Signed in, redirect to the app.' },
        '400': response('ValidationError'),
        ...errors(501, 502),
      },
    }),
  },

  // ----------------------------------------------------------------- users
  '/users/{id}': {
    get: op({
      tags: ['Users'],
      operationId: 'getUser',
      summary: 'Get a user (yourself, or any user as admin)',
      'x-service': 'user-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'User id')],
      responses: {
        '200': okJson('The user.', {
          type: 'object',
          required: ['user'],
          properties: { user: ref('User') },
        }),
        ...errors(400, 401, 403, 404),
      },
    }),
    patch: op({
      tags: ['Users'],
      operationId: 'updateUser',
      summary: 'Update profile (email, first and last name)',
      description: 'Roles, password and Google fields cannot be changed here.',
      'x-service': 'user-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'User id')],
      requestBody: body('UpdateProfileRequest', { firstName: 'Jane' }),
      responses: {
        '200': okJson('The updated user.', {
          type: 'object',
          required: ['user'],
          properties: { user: ref('User') },
        }),
        ...errors(400, 401, 403, 404, 409),
      },
    }),
    delete: op({
      tags: ['Users'],
      operationId: 'deleteUser',
      summary: 'Delete a user (yourself, or any user as admin)',
      'x-service': 'user-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'User id')],
      responses: { '204': { description: 'Deleted.' }, ...errors(400, 401, 403, 404) },
    }),
  },
  '/users/{id}/password': {
    patch: op({
      tags: ['Users'],
      operationId: 'changePassword',
      summary: 'Change your password',
      description:
        'Requires the old password, so only the account owner can do it (not admins).',
      'x-service': 'user-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Your own user id')],
      requestBody: body('ChangePasswordRequest'),
      responses: {
        '204': { description: 'Password changed.' },
        ...errors(400, 401, 403),
      },
    }),
  },

  // -------------------------------------------------------------- products
  '/products': {
    get: op({
      tags: ['Products'],
      operationId: 'listProducts',
      summary: 'List and search products',
      description:
        'Newest first by default, relevance when `q` is set. An explicit `sort` overrides relevance. `price` is the selling price; `originalPrice` exists only on discounted products.',
      'x-service': 'product-service',
      parameters: [
        { name: 'category', in: 'query', schema: { type: 'string' }, example: 'women' },
        {
          name: 'q',
          in: 'query',
          description: 'Full-text search on name and description (stemmed).',
          schema: { type: 'string', maxLength: 100 },
          example: 'denim',
        },
        { name: 'variant', in: 'query', schema: { type: 'string' }, example: 'summer' },
        {
          name: 'ids',
          in: 'query',
          description:
            'Comma-separated product ids (max 100). Used to hydrate the guest cart.',
          schema: { type: 'string' },
        },
        {
          name: 'sort',
          in: 'query',
          schema: { type: 'string', enum: [...PRODUCT_SORTS] },
        },
        {
          name: 'page',
          in: 'query',
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
        },
      ],
      responses: {
        '200': okJson('A page of products.', ref('ProductPage')),
        ...errors(400),
      },
    }),
    post: op({
      tags: ['Products'],
      operationId: 'createProduct',
      summary: 'Create a product (admin)',
      description: '`originalPrice`, when given, must be greater than `price`.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      requestBody: body('ProductInput', exampleProduct),
      responses: { '201': okJson('Created.', ref('Product')), ...errors(400, 401, 403) },
    }),
  },
  '/products/{id}': {
    get: op({
      tags: ['Products'],
      operationId: 'getProduct',
      summary: 'Get one product',
      'x-service': 'product-service',
      parameters: [pathId('id', 'Product id')],
      responses: { '200': okJson('The product.', ref('Product')), ...errors(400, 404) },
    }),
    patch: op({
      tags: ['Products'],
      operationId: 'updateProduct',
      summary: 'Update a product (admin)',
      description:
        'Send any subset of fields (`price: 0` is valid). `originalPrice: null` removes the discount. The discount rule is also checked against the stored price when only one side changes.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Product id')],
      requestBody: body('ProductPatch', { price: 49.9 }),
      responses: {
        '200': okJson('Updated.', ref('Product')),
        ...errors(400, 401, 403, 404),
      },
    }),
    delete: op({
      tags: ['Products'],
      operationId: 'deleteProduct',
      summary: 'Delete a product (admin)',
      description: 'Carts drop the product the next time they are read.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Product id')],
      responses: { '204': { description: 'Deleted.' }, ...errors(400, 401, 403, 404) },
    }),
  },

  '/products/{id}/reviews': {
    get: op({
      tags: ['Products'],
      operationId: 'listReviews',
      summary: 'Reviews of a product',
      description:
        'Newest first, with the average and the number of reviews per star (`distribution[0]` = 1 star).',
      'x-service': 'product-service',
      parameters: [
        pathId('id', 'Product id'),
        {
          name: 'page',
          in: 'query',
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
      ],
      responses: {
        '200': okJson('A page of reviews.', ref('ReviewPage')),
        ...errors(400, 404),
      },
    }),
    put: op({
      tags: ['Products'],
      operationId: 'saveReview',
      summary: 'Write or replace your review',
      description:
        'One review per user and product: a second call replaces the first. The product `rating` becomes the average of its reviews.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Product id')],
      requestBody: body('ReviewInput', {
        rating: 5,
        comment: 'Lovely fabric, fits true to size.',
        authorName: 'Anna',
      }),
      responses: { '200': okJson('Saved.', ref('Review')), ...errors(400, 401, 404) },
    }),
  },
  '/products/{id}/reviews/{reviewId}': {
    delete: op({
      tags: ['Products'],
      operationId: 'deleteReview',
      summary: 'Delete a review (author or admin)',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Product id'), pathId('reviewId', 'Review id')],
      responses: { '204': { description: 'Deleted.' }, ...errors(400, 401, 403, 404) },
    }),
  },

  '/wishlist': {
    get: op({
      tags: ['Wishlist'],
      operationId: 'getWishlist',
      summary: 'Your saved products',
      description:
        'Full product records, most recently saved first. Products deleted since they were saved drop out. The user always comes from the JWT.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      responses: {
        '200': okJson('The saved products.', {
          type: 'object',
          required: ['items', 'total'],
          properties: {
            items: { type: 'array', items: ref('Product') },
            total: { type: 'integer' },
          },
        }),
        ...errors(401),
      },
    }),
  },
  '/wishlist/{productId}': {
    put: op({
      tags: ['Wishlist'],
      operationId: 'saveToWishlist',
      summary: 'Save a product',
      description: 'Saving a product twice is fine. At most 100 products per user.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('productId', 'Product id')],
      responses: { '204': { description: 'Saved.' }, ...errors(400, 401, 404) },
    }),
    delete: op({
      tags: ['Wishlist'],
      operationId: 'removeFromWishlist',
      summary: 'Remove a product from your wishlist',
      description: 'Removing a product that is not saved is fine.',
      'x-service': 'product-service',
      security: SESSION_AUTH,
      parameters: [pathId('productId', 'Product id')],
      responses: { '204': { description: 'Removed.' }, ...errors(400, 401) },
    }),
  },

  // ------------------------------------------------------------------ cart
  '/cart': {
    get: op({
      tags: ['Cart'],
      operationId: 'getCart',
      summary: 'Your cart, with current product data and totals',
      description:
        'Lines are populated from product-service (current prices). Products deleted since they were added are pruned. The user always comes from the JWT.',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      responses: { '200': okJson('The cart.', ref('Cart')), ...errors(401, 502) },
    }),
    delete: op({
      tags: ['Cart'],
      operationId: 'clearCart',
      summary: 'Empty your cart',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      responses: { '204': { description: 'Cart emptied.' }, ...errors(401) },
    }),
  },
  '/cart/items': {
    post: op({
      tags: ['Cart'],
      operationId: 'addCartItem',
      summary: 'Add a product (adds to the existing quantity)',
      description:
        'Products with a stock table need `size` (and `color` when they have colours); other products must omit both. Adding past the stock answers `409 out_of_stock` with `details.available`.',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      requestBody: body('AddCartItemRequest', {
        productId: '000000000000000000000001',
        color: 'Black',
        size: 'M',
        quantity: 1,
      }),
      responses: {
        '201': okJson('The updated cart.', ref('Cart')),
        ...errors(400, 401, 404, 409, 502),
      },
    }),
  },
  '/cart/items/{productId}': {
    patch: op({
      tags: ['Cart'],
      operationId: 'setCartItemQuantity',
      summary: 'Set a line quantity (0 removes it)',
      description:
        'The line is identified by product id plus the `color` and `size` query parameters (omit both for products without a stock table). Above the stock the answer is `409 out_of_stock`.',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      parameters: [pathId('productId', 'Product id'), ...lineParams],
      requestBody: body('SetCartItemRequest', { quantity: 2 }),
      responses: {
        '200': okJson('The updated cart.', ref('Cart')),
        ...errors(400, 401, 409, 502),
      },
    }),
    delete: op({
      tags: ['Cart'],
      operationId: 'removeCartItem',
      summary: 'Remove a line',
      description:
        'Identified like the quantity endpoint: product id plus `color` and `size`.',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      parameters: [pathId('productId', 'Product id'), ...lineParams],
      responses: {
        '200': okJson('The updated cart.', ref('Cart')),
        ...errors(400, 401, 502),
      },
    }),
  },
  '/cart/merge': {
    post: op({
      tags: ['Cart'],
      operationId: 'mergeCart',
      summary: 'Merge a guest cart into your cart',
      description:
        'Quantities are summed with the server cart (capped at 99 and at the stock). Unknown products, colours and sizes are ignored. The web app calls this right after sign-in.',
      'x-service': 'cart-service',
      security: SESSION_AUTH,
      requestBody: body('MergeCartRequest', {
        items: [{ productId: '000000000000000000000001', quantity: 2 }],
      }),
      responses: {
        '200': okJson('The merged cart.', ref('Cart')),
        ...errors(400, 401, 502),
      },
    }),
  },

  // ------------------------------------------------------------------ orders
  '/orders': {
    post: op({
      tags: ['Orders'],
      operationId: 'checkout',
      summary: 'Place an order and start the Stripe payment',
      description:
        'Turns your cart into a pending order: prices and stock come from the services (never from the request), the stock is reserved, and a Stripe Checkout Session is opened. Send the browser to `checkoutUrl`. The bag is emptied only once the payment is confirmed. Answers `503 payments_not_configured` while no Stripe key is set, and `409 out_of_stock` if something is no longer available.',
      'x-service': 'order-service',
      security: SESSION_AUTH,
      requestBody: body('CheckoutRequest', {
        shipping: {
          fullName: 'Ada Lovelace',
          line1: '1 Analytical Way',
          city: 'Helsinki',
          postalCode: '00100',
          country: 'FI',
        },
      }),
      responses: {
        '201': okJson('The pending order and where to pay.', {
          type: 'object',
          required: ['order', 'checkoutUrl'],
          properties: {
            order: ref('Order'),
            checkoutUrl: { type: 'string', format: 'uri' },
          },
        }),
        ...errors(400, 401, 409, 502, 503),
      },
    }),
    get: op({
      tags: ['Orders'],
      operationId: 'listOrders',
      summary: 'Your orders, newest first',
      description:
        "Admins can pass `all=true` to list every customer's orders. Unpaid orders older than the payment session are settled (paid or cancelled) before listing.",
      'x-service': 'order-service',
      security: SESSION_AUTH,
      parameters: [
        {
          name: 'all',
          in: 'query',
          description: "Admin only: every customer's orders.",
          schema: { type: 'boolean' },
        },
        {
          name: 'page',
          in: 'query',
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
        },
      ],
      responses: {
        '200': okJson('A page of orders.', ref('OrderPage')),
        ...errors(400, 401, 403),
      },
    }),
  },
  '/orders/{id}': {
    get: op({
      tags: ['Orders'],
      operationId: 'getOrder',
      summary: 'One order',
      description: "Owner or admin. Someone else's order looks like a missing one (404).",
      'x-service': 'order-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Order id')],
      responses: { '200': okJson('The order.', ref('Order')), ...errors(400, 401, 404) },
    }),
  },
  '/orders/{id}/confirm': {
    post: op({
      tags: ['Orders'],
      operationId: 'confirmOrder',
      summary: 'Verify the payment after coming back from Stripe',
      description:
        'Asks Stripe whether the session was paid. If so the order becomes `paid`, the units count as sold and the bag is emptied; if the session expired it becomes `cancelled` and the stock is released. Safe to call repeatedly: it takes effect once. No request body.',
      'x-service': 'order-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Order id')],
      responses: {
        '200': okJson('The order in its current state.', ref('Order')),
        ...errors(400, 401, 404, 502),
      },
    }),
  },
  '/orders/{id}/cancel': {
    post: op({
      tags: ['Orders'],
      operationId: 'cancelOrder',
      summary: 'Abandon an unpaid order',
      description:
        'Releases the reserved stock and closes the Stripe session. The bag is kept. If the payment actually went through (for example in another tab) the order is returned as `paid` instead. A paid order cannot be cancelled (409). No request body.',
      'x-service': 'order-service',
      security: SESSION_AUTH,
      parameters: [pathId('id', 'Order id')],
      responses: {
        '200': okJson('The order in its current state.', ref('Order')),
        ...errors(400, 401, 404, 409, 502),
      },
    }),
  },
}

const errorBody = (extra: Json = {}) => ({
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', example: 'validation_error' },
        message: { type: 'string' },
        ...extra,
      },
    },
  },
})
const errorResponse = (description: string, code: string, message: string) => ({
  description,
  content: jsonContent(ref('Error'), { error: { code, message } }),
})

export function buildOpenApiSpec(): Json {
  return {
    openapi: '3.1.0',
    info: {
      title: 'AMOUR API',
      version: '1.0.0',
      description: [
        'Public HTTP API of the AMOUR platform, as routed by the Traefik gateway under `/api/v1`.',
        '',
        '**Trying it out**: call `POST /auth/login` (or register) first. The server sets an httpOnly `access_token` cookie that this page sends automatically, so the protected endpoints then work. You can also paste a JWT into **Authorize** (Bearer). Admin endpoints need an admin account (see `ADMIN_SEED_*` in `.env`).',
        '',
        '**Errors** share one envelope: `{ "error": { "code", "message", "details?" } }`. Validation failures are `400 validation_error` with `details: [{ path, message }]`.',
        '',
        '**Rate limiting**: the credential endpoints (login, register, forgot/reset password, Google) are limited per client IP by the gateway (60/min, burst 20) and answer `429` beyond that.',
        '',
        '**Tracing**: send `x-request-id` to correlate logs across services; every response echoes it.',
        '',
        'The services that own each endpoint are shown as `x-service`. Request schemas are generated from the validation schemas the services use.',
      ].join('\n'),
    },
    servers: [{ url: '/api/v1', description: 'Gateway (same origin as this page)' }],
    tags: [
      {
        name: 'Auth',
        description: 'Sessions, password reset, Google sign-in (user-service)',
      },
      { name: 'Users', description: 'Profile management (user-service)' },
      {
        name: 'Products',
        description: 'Catalogue, search and admin management (product-service)',
      },
      { name: 'Wishlist', description: 'Saved products per user (product-service)' },
      { name: 'Cart', description: 'Per-user cart (cart-service)' },
      {
        name: 'Orders',
        description: 'Checkout with Stripe (test mode) and order history (order-service)',
      },
    ],
    paths,
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'access_token',
          description:
            'Set by login/register; sent automatically by the browser. (Swagger UI cannot set cookies itself: log in with the endpoint above.)',
        },
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      responses: {
        ValidationError: {
          description: 'Invalid request.',
          content: jsonContent(ref('ValidationError'), {
            error: {
              code: 'validation_error',
              message: 'Invalid request',
              details: [
                { path: 'price', message: 'Too small: expected number to be >=0' },
              ],
            },
          }),
        },
        Unauthorized: errorResponse(
          'Missing, invalid or expired session.',
          'unauthorized',
          'Authentication required',
        ),
        Forbidden: errorResponse(
          'Not allowed for this account.',
          'forbidden',
          'Forbidden',
        ),
        NotFound: errorResponse('Resource not found.', 'not_found', 'Not found'),
        Conflict: errorResponse(
          'Already exists (for example email or username).',
          'conflict',
          'Conflict',
        ),
        TooManyRequests: {
          description: 'Rate limited by the gateway (plain text body).',
          content: {
            'text/plain': { schema: { type: 'string', example: 'Too Many Requests' } },
          },
        },
        NotConfigured: errorResponse(
          'Feature not configured on this server.',
          'not_configured',
          'Google sign-in is not configured',
        ),
        PaymentsUnavailable: errorResponse(
          'Payments are not configured on this server (no Stripe key).',
          'payments_not_configured',
          'Payments are not set up on this server yet',
        ),
        BadGateway: errorResponse(
          'A service this request depends on is unavailable.',
          'upstream_error',
          'product-service unavailable',
        ),
      },
      schemas: {
        ObjectId: fromZod(objectId),
        Message: {
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string' } },
        },
        Error: errorBody({ details: {} }),
        ValidationError: errorBody({
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: { path: { type: 'string' }, message: { type: 'string' } },
            },
          },
        }),
        User: {
          type: 'object',
          required: ['_id', 'email', 'isAdmin', 'isBan', 'date'],
          description: 'Never includes the password hash.',
          properties: {
            _id: ref('ObjectId'),
            username: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            email: { type: 'string', format: 'email' },
            avatar: { type: 'string' },
            google: { type: 'object', properties: { name: { type: 'string' } } },
            isAdmin: { type: 'boolean' },
            isBan: { type: 'boolean' },
            date: { type: 'string', format: 'date-time' },
          },
        },
        Product: {
          type: 'object',
          required: ['_id', 'name', 'price', 'sold', 'images', 'category', 'date'],
          properties: {
            _id: ref('ObjectId'),
            name: { type: 'string' },
            price: { type: 'number', description: 'Selling price (carts use this).' },
            originalPrice: {
              type: 'number',
              description:
                'Price before discount. Only present when discounted; display only.',
            },
            rating: { type: 'number', minimum: 0, maximum: 5 },
            sold: { type: 'integer', minimum: 0 },
            images: { type: 'array', items: { type: 'string' } },
            description: { type: 'string' },
            category: { type: 'string' },
            variants: { type: 'array', items: { type: 'string' } },
            size: {
              oneOf: [{ type: 'string' }, { type: 'number' }],
              description: 'Single size for products without a stock table (`skus`).',
            },
            colors: { type: 'array', items: ref('Color') },
            skus: {
              type: 'array',
              items: ref('Sku'),
              description:
                'Stock per colour and size. When present the product must be bought with a size (and a colour when it has colours); when absent there is no stock tracking.',
            },
            date: { type: 'string', format: 'date-time' },
          },
        },
        Color: {
          type: 'object',
          required: ['name', 'hex'],
          properties: {
            name: { type: 'string', example: 'Black' },
            hex: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', example: '#111111' },
            images: {
              type: 'array',
              items: { type: 'string' },
              description: 'Photos shown for this colour instead of the product photos.',
            },
          },
        },
        Sku: {
          type: 'object',
          required: ['size', 'stock'],
          properties: {
            color: { type: 'string', description: 'One of the product colours.' },
            size: { type: 'string', example: 'M' },
            stock: { type: 'integer', minimum: 0, description: 'Units in stock.' },
          },
        },
        ProductPage: {
          type: 'object',
          required: ['items', 'total', 'page', 'limit'],
          properties: {
            items: { type: 'array', items: ref('Product') },
            total: { type: 'integer' },
            page: { type: 'integer' },
            limit: { type: 'integer' },
          },
        },
        ReviewInput: fromZod(reviewInputSchema),
        Review: {
          type: 'object',
          required: [
            '_id',
            'productId',
            'userId',
            'authorName',
            'rating',
            'comment',
            'date',
          ],
          properties: {
            _id: ref('ObjectId'),
            productId: ref('ObjectId'),
            userId: ref('ObjectId'),
            authorName: { type: 'string' },
            rating: { type: 'integer', minimum: 1, maximum: 5 },
            comment: { type: 'string' },
            date: { type: 'string', format: 'date-time' },
          },
        },
        ReviewPage: {
          type: 'object',
          required: [
            'items',
            'total',
            'page',
            'limit',
            'count',
            'average',
            'distribution',
          ],
          properties: {
            items: { type: 'array', items: ref('Review') },
            total: { type: 'integer' },
            page: { type: 'integer' },
            limit: { type: 'integer' },
            count: { type: 'integer', description: 'Number of reviews of the product.' },
            average: { type: ['number', 'null'], description: 'null without reviews.' },
            distribution: {
              type: 'array',
              items: { type: 'integer' },
              minItems: 5,
              maxItems: 5,
              description: 'Reviews per star, index 0 = 1 star.',
            },
          },
        },
        CartLine: {
          type: 'object',
          required: ['product', 'quantity', 'stock'],
          properties: {
            product: ref('Product'),
            quantity: { type: 'integer', minimum: 1 },
            color: { type: 'string' },
            size: { type: 'string' },
            stock: {
              type: ['integer', 'null'],
              description:
                'Units available for this colour and size; null when the product has no stock table. Can be below `quantity` if stock dropped after adding.',
            },
          },
        },
        Cart: {
          type: 'object',
          required: ['items', 'totalQuantity', 'subtotal'],
          properties: {
            items: { type: 'array', items: ref('CartLine') },
            totalQuantity: { type: 'integer' },
            subtotal: {
              type: 'number',
              description: 'Sum of price × quantity, before VAT.',
            },
          },
        },
        OrderLine: {
          type: 'object',
          required: ['productId', 'name', 'unitCents', 'quantity'],
          description:
            'A snapshot taken at checkout: it does not change if the product does.',
          properties: {
            productId: ref('ObjectId'),
            name: { type: 'string' },
            image: { type: 'string' },
            color: { type: 'string' },
            size: { type: 'string' },
            unitCents: { type: 'integer', description: 'Unit price in euro cents.' },
            quantity: { type: 'integer', minimum: 1 },
          },
        },
        Order: {
          type: 'object',
          required: [
            '_id',
            'number',
            'userId',
            'status',
            'lines',
            'subtotalCents',
            'vatCents',
            'totalCents',
            'currency',
            'shipping',
            'createdAt',
          ],
          properties: {
            _id: ref('ObjectId'),
            number: {
              type: 'string',
              example: 'AM-7K2QX9TB',
              description: 'Shown to the customer.',
            },
            userId: { type: 'string' },
            status: {
              type: 'string',
              enum: ['pending', 'paid', 'cancelled'],
              description:
                '`pending` while the payment is open (stock reserved); `paid` once Stripe confirms; `cancelled` if abandoned or expired (stock released).',
            },
            lines: { type: 'array', items: ref('OrderLine') },
            subtotalCents: { type: 'integer' },
            vatCents: { type: 'integer' },
            totalCents: {
              type: 'integer',
              description: 'subtotal + VAT. This is what Stripe charges.',
            },
            currency: { type: 'string', enum: ['eur'] },
            shipping: ref('Shipping'),
            createdAt: { type: 'string', format: 'date-time' },
            paidAt: { type: 'string', format: 'date-time' },
            cancelledAt: { type: 'string', format: 'date-time' },
          },
        },
        OrderPage: {
          type: 'object',
          required: ['items', 'total', 'page', 'limit'],
          properties: {
            items: { type: 'array', items: ref('Order') },
            total: { type: 'integer' },
            page: { type: 'integer' },
            limit: { type: 'integer' },
          },
        },
        // generated from the validation schemas the services use
        Shipping: fromZod(shippingSchema),
        CheckoutRequest: fromZod(checkoutSchema),
        RegisterRequest: fromZod(registerSchema),
        LoginRequest: fromZod(loginSchema),
        UpdateProfileRequest: fromZod(updateProfileSchema),
        ChangePasswordRequest: fromZod(changePasswordSchema),
        ForgotPasswordRequest: fromZod(forgotPasswordSchema),
        ResetPasswordRequest: fromZod(resetPasswordSchema),
        ProductInput: fromZod(productInputSchema),
        ProductPatch: fromZod(productPatchSchema),
        AddCartItemRequest: fromZod(addCartItemSchema),
        SetCartItemRequest: fromZod(setCartItemSchema),
        MergeCartRequest: fromZod(mergeCartSchema),
      },
    },
  }
}

export const openApiSpec = buildOpenApiSpec()

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const

/** "GET /products/{id}" for every operation in the spec, optionally limited to one path prefix. */
export function specOperations(spec: Json = openApiSpec, prefix = ''): string[] {
  const out: string[] = []
  for (const [path, item] of Object.entries(spec.paths as Record<string, Json>)) {
    if (prefix && path !== prefix && !path.startsWith(`${prefix}/`)) continue
    for (const m of METHODS) if (item[m]) out.push(`${m.toUpperCase()} ${path}`)
  }
  return out.sort()
}

interface Layer {
  route?: { path: string; methods: Record<string, boolean> }
  handle?: { stack?: Layer[] }
}

/**
 * The operations an Express router really serves, in the spec's notation. `prefix` is where the router
 * is mounted (`app.use('/api/v1/products', router)` -> '/products', since the spec's server is /api/v1).
 */
export function routerOperations(router: Router, prefix: string): string[] {
  const out: string[] = []
  const walk = (layers: Layer[]) => {
    for (const layer of layers) {
      if (layer.route) {
        const path =
          layer.route.path === '/' ? '' : layer.route.path.replace(/:(\w+)/g, '{$1}')
        for (const m of METHODS) {
          if (layer.route.methods[m]) out.push(`${m.toUpperCase()} ${prefix}${path}`)
        }
      } else if (layer.handle?.stack) walk(layer.handle.stack)
    }
  }
  walk((router as unknown as { stack: Layer[] }).stack)
  return out.sort()
}
