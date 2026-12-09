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
export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  price: z.number().min(0),
  images: z.array(z.string().trim().min(4)).min(1, 'At least one image'),
  description: z.string().trim().max(2000).optional(),
  category: z.string().trim().toLowerCase().min(2).max(50),
  variants: z.array(z.string().trim().min(1).max(50)).optional(),
  size: z.union([z.string().trim().min(1), z.number()]),
})
export const productPatchSchema = productInputSchema.partial()

export const productQuerySchema = z.object({
  category: z.string().trim().toLowerCase().optional(),
  q: z.string().trim().max(100).optional(),
  variant: z.string().trim().optional(),
  ids: z
    .string()
    .transform((s) => s.split(',').filter(Boolean))
    .pipe(z.array(objectId).max(100))
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// --- cart-service ---
export const quantitySchema = z.number().int().min(0).max(99)
export const addCartItemSchema = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(99).default(1),
})
export const setCartItemSchema = z.object({ quantity: quantitySchema })
export const mergeCartSchema = z.object({
  items: z
    .array(z.object({ productId: objectId, quantity: z.number().int().min(1).max(99) }))
    .max(100),
})

// --- internal ---
export const internalEmailSchema = z.object({
  to: emailSchema,
  subject: z.string().min(1).max(200),
  html: z.string().min(1).max(100_000),
  text: z.string().max(100_000).optional(),
})
