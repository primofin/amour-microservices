import { z } from 'zod'
import {
  changePasswordSchema,
  emailSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@amour/common/schemas'
import type { ProductInput } from '../api/types'

// Validation shared with the backend services (single source of truth, legacy defect D20).
export { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema }

/** Optional text inputs arrive as '' from the DOM. */
const optionalName = z.union([
  z.literal(''),
  z.string().trim().min(2, 'Too short').max(50, 'Too long'),
])

export const registerFormSchema = registerSchema.extend({
  firstName: optionalName,
  lastName: optionalName,
})
export type RegisterForm = z.infer<typeof registerFormSchema>

export const profileFormSchema = z.object({
  email: emailSchema,
  firstName: optionalName,
  lastName: optionalName,
})
export type ProfileForm = z.infer<typeof profileFormSchema>

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Too short').max(100, 'Too long'),
  price: z
    .string()
    .trim()
    .refine(
      (v) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0,
      'Enter a valid price',
    ),
  images: z
    .array(z.object({ url: z.string().trim().min(4, 'Too short') }))
    .min(1, 'Add at least one image'),
  description: z.string().trim().max(2000, 'Too long'),
  category: z.string().trim().min(2, 'Too short').max(50, 'Too long'),
  variants: z.array(z.object({ value: z.string().trim() })),
  size: z.string().trim().min(1, 'Required'),
})
export type ProductForm = z.infer<typeof productFormSchema>

export const emptyProductForm: ProductForm = {
  name: '',
  price: '',
  images: [{ url: '' }],
  description: '',
  category: '',
  variants: [],
  size: '',
}

/** Legacy products store `size` as either a number or a string. */
export function toProductInput(v: ProductForm): ProductInput {
  const size = /^\d+(\.\d+)?$/.test(v.size) ? Number(v.size) : v.size
  return {
    name: v.name,
    price: Number(v.price),
    images: v.images.map((i) => i.url),
    description: v.description || undefined,
    category: v.category.toLowerCase(),
    variants: v.variants.map((x) => x.value).filter(Boolean),
    size,
  }
}

export function fromProduct(p: ProductInput): ProductForm {
  return {
    name: p.name,
    price: String(p.price),
    images: p.images.length > 0 ? p.images.map((url) => ({ url })) : [{ url: '' }],
    description: p.description ?? '',
    category: p.category,
    variants: (p.variants ?? []).map((value) => ({ value })),
    size: String(p.size),
  }
}

export const emptyToUndefined = (v: string): string | undefined =>
  v === '' ? undefined : v
