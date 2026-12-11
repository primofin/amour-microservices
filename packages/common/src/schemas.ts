import { z } from 'zod'

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')

export const passwordSchema = z.string().min(8, 'Minimum 8 characters').max(128)
export const usernameSchema = z.string().trim().min(6, 'Minimum 6 characters').max(50)
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email('Invalid email'))
const nameSchema = z.string().trim().min(2, 'Too short').max(50, 'Too long')

// --- user-service ---
export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
})

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
})

export const updateProfileSchema = z
  .object({ email: emailSchema, firstName: nameSchema, lastName: nameSchema })
  .partial()

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
})

export const forgotPasswordSchema = z.object({ email: emailSchema })
export const resetPasswordSchema = z.object({ password: passwordSchema })

// --- product-service ---
export const PRODUCT_SORTS = ['newest', 'sold', 'priceAsc', 'priceDesc'] as const

export const MAX_STOCK = 100_000

export const colorSchema = z.object({
  name: z.string().trim().min(1).max(30),
  /** Swatch colour, #rrggbb. */
  hex: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a #rrggbb colour'),
  /** Photos for this colour; the product page shows them instead of the product's own when set. */
  images: z.array(z.string().trim().min(4)).max(10).optional(),
})

/** One purchasable combination and how many units are in stock. */
export const skuSchema = z.object({
  color: z.string().trim().min(1).max(30).optional(),
  size: z.string().trim().min(1).max(20),
  stock: z.number().int().min(0).max(MAX_STOCK),
})

/**
 * Cross-field rules for colours and sizes, applied to a whole product (a patch is merged with the stored
 * product first). Returns a message, or null when valid. Without `skus` a product behaves as before: one
 * `size`, no stock tracking.
 */
export function variantIssue(p: {
  size?: string | number | undefined
  colors?: { name: string }[] | undefined
  skus?: { color?: string | undefined; size: string }[] | undefined
}): string | null {
  const colors = p.colors ?? []
  const skus = p.skus ?? []
  if (skus.length === 0) {
    if (colors.length > 0) return 'Colours need at least one size with stock'
    return p.size === undefined || p.size === '' ? 'Size is required' : null
  }
  const names = colors.map((c) => c.name.toLowerCase())
  if (new Set(names).size !== names.length) return 'Colour names must be unique'
  const seen = new Set<string>()
  for (const s of skus) {
    const color = s.color?.toLowerCase()
    if (colors.length > 0 && (color === undefined || !names.includes(color)))
      return `Unknown colour "${s.color ?? ''}" in the stock table`
    if (colors.length === 0 && color !== undefined)
      return 'The stock table names a colour but the product has no colours'
    const key = `${color ?? ''}|${s.size.toLowerCase()}`
    if (seen.has(key)) return 'Each colour and size can appear only once'
    seen.add(key)
  }
  for (const n of names)
    if (!skus.some((s) => s.color?.toLowerCase() === n))
      return `Colour "${n}" has no sizes`
  return null
}

const productFields = z.object({
  name: z.string().trim().min(2).max(100),
  price: z.number().min(0),
  /** Price before discount. When set it must be above `price`; the UI derives the "-20%" badge from it. */
  originalPrice: z.number().min(0).optional(),
  /** Average rating 0-5. Admin-editable until a reviews service exists. */
  rating: z.number().min(0).max(5).optional(),
  /** Units sold. Admin-editable until an order service exists. */
  sold: z.number().int().min(0).optional(),
  images: z.array(z.string().trim().min(4)).min(1, 'At least one image'),
  description: z.string().trim().max(2000).optional(),
  category: z.string().trim().toLowerCase().min(2).max(50),
  variants: z.array(z.string().trim().min(1).max(50)).optional(),
  /** Single size for products without a stock table. Optional when `skus` is given. */
  size: z.union([z.string().trim().min(1), z.number()]).optional(),
  colors: z.array(colorSchema).max(12).optional(),
  skus: z.array(skuSchema).max(200).optional(),
})

const discountMessage = 'Original price must be higher than the price'
export const productInputSchema = productFields
  .refine((p) => p.originalPrice === undefined || p.originalPrice > p.price, {
    message: discountMessage,
    path: ['originalPrice'],
  })
  .superRefine((p, ctx) => {
    const issue = variantIssue(p)
    if (issue) ctx.addIssue({ code: 'custom', message: issue, path: ['skus'] })
  })
/** `originalPrice: null` removes the discount. The cross-check against the stored price happens in the service. */
export const productPatchSchema = productFields
  .partial()
  .extend({ originalPrice: z.number().min(0).nullable().optional() })
  .refine(
    (p) =>
      typeof p.originalPrice !== 'number' ||
      p.price === undefined ||
      p.originalPrice > p.price,
    { message: discountMessage, path: ['originalPrice'] },
  )

export const productQuerySchema = z.object({
  category: z.string().trim().toLowerCase().optional(),
  q: z.string().trim().max(100).optional(),
  variant: z.string().trim().optional(),
  ids: z
    .string()
    .transform((s) => s.split(',').filter(Boolean))
    .pipe(z.array(objectId).max(100))
    .optional(),
  /** Omitted = newest first (or relevance when searching). */
  sort: z.enum(PRODUCT_SORTS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// --- product reviews (product-service) ---
export const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(1000),
  /** Name shown next to the review. */
  authorName: z.string().trim().min(1).max(40),
})

export const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

// --- cart-service ---
export const quantitySchema = z.number().int().min(0).max(99)
/** Which variant of a product a cart line is for. Both are omitted for products without a stock table. */
const lineVariant = {
  color: z.string().trim().min(1).max(30).optional(),
  size: z.string().trim().min(1).max(20).optional(),
}
export const addCartItemSchema = z.object({
  productId: objectId,
  ...lineVariant,
  quantity: z.number().int().min(1).max(99).default(1),
})
export const setCartItemSchema = z.object({ quantity: quantitySchema })
/** Identifies the line to change or remove (PATCH/DELETE /cart/items/:productId). */
export const cartLineQuerySchema = z.object(lineVariant)
export const mergeCartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: objectId,
        ...lineVariant,
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .max(100),
})

// --- order-service ---
export const ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const

export const shippingSchema = z.object({
  fullName: z.string().trim().min(2, 'Too short').max(100),
  line1: z.string().trim().min(3, 'Too short').max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, 'Too short').max(100),
  postalCode: z.string().trim().min(2, 'Too short').max(20),
  /** ISO 3166-1 alpha-2, e.g. FI */
  country: z.string().trim().length(2, 'Use a 2-letter country code').toUpperCase(),
})
export const checkoutSchema = z.object({ shipping: shippingSchema })
export const orderQuerySchema = z.object({
  /** Admins only: every user's orders. */
  all: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// --- internal ---
/** One line of stock to reserve, release or count as sold (product-service /internal/stock/*). */
export const stockLineSchema = z.object({
  productId: objectId,
  color: z.string().trim().min(1).max(30).optional(),
  size: z.string().trim().min(1).max(20).optional(),
  quantity: z.number().int().min(1).max(99),
})
export const stockRequestSchema = z.object({
  items: z.array(stockLineSchema).min(1).max(100),
})
export const internalEmailSchema = z.object({
  to: emailSchema,
  subject: z.string().min(1).max(200),
  html: z.string().min(1).max(100_000),
  text: z.string().max(100_000).optional(),
})
