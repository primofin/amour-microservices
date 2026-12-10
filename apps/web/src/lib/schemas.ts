import { z } from 'zod'
import {
  changePasswordSchema,
  emailSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  shippingSchema,
} from '@amour/common/schemas'
import type { ProductInput, ProductPatch } from '../api/types'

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

/** "XS, S, m" → ['XS', 'S', 'm'], trimmed, empty entries dropped, duplicates (any case) removed. */
export function parseSizes(text: string): string[] {
  const seen = new Set<string>()
  return text
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '' && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
}

/** Key of one stock cell: the colour's form key (or "_" without colours) and the size. */
export const NO_COLOR_KEY = '_'
export const stockKey = (colorKey: string, size: string) => `${colorKey}|${size}`

export const productFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Too short').max(100, 'Too long'),
    price: z
      .string()
      .trim()
      .refine(
        (v) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0,
        'Enter a valid price',
      ),
    originalPrice: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0),
        'Enter a valid price',
      ),
    rating: z
      .string()
      .trim()
      .refine(
        (v) =>
          v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 5),
        'Rating is between 0 and 5',
      ),
    sold: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d+$/.test(v), 'Enter a whole number'),
    images: z
      .array(z.object({ url: z.string().trim().min(4, 'Too short') }))
      .min(1, 'Add at least one image'),
    description: z.string().trim().max(2000, 'Too long'),
    category: z.string().trim().min(2, 'Too short').max(50, 'Too long'),
    variants: z.array(z.object({ value: z.string().trim() })),
    // single size: only needed when there is no stock table (see `sizes`)
    size: z.string().trim(),
    colors: z.array(
      z.object({ key: z.string(), name: z.string().trim(), hex: z.string() }),
    ),
    /** Comma-separated sizes of the stock table; empty = no stock tracking. */
    sizes: z.string(),
    stock: z.record(z.string(), z.string()),
  })
  .refine((v) => v.originalPrice === '' || Number(v.originalPrice) > Number(v.price), {
    message: 'Original price must be higher than the price',
    path: ['originalPrice'],
  })
  .superRefine((v, ctx) => {
    const sizes = parseSizes(v.sizes)
    const named = v.colors.filter((c) => c.name !== '')
    if (sizes.length === 0) {
      if (named.length > 0)
        ctx.addIssue({
          code: 'custom',
          path: ['sizes'],
          message: 'Add sizes for the colours',
        })
      if (v.size === '')
        ctx.addIssue({ code: 'custom', path: ['size'], message: 'Required' })
      return
    }
    const seen = new Set<string>()
    v.colors.forEach((c, i) => {
      if (c.name === '')
        ctx.addIssue({
          code: 'custom',
          path: ['colors', i, 'name'],
          message: 'Name the colour',
        })
      else if (seen.has(c.name.toLowerCase()))
        ctx.addIssue({
          code: 'custom',
          path: ['colors', i, 'name'],
          message: 'Duplicate colour',
        })
      seen.add(c.name.toLowerCase())
      if (!/^#[0-9a-f]{6}$/i.test(c.hex))
        ctx.addIssue({
          code: 'custom',
          path: ['colors', i, 'hex'],
          message: 'Pick a colour',
        })
    })
    const keys = v.colors.length > 0 ? v.colors.map((c) => c.key) : [NO_COLOR_KEY]
    const bad = keys.some((k) =>
      sizes.some((s) => {
        const cell = (v.stock[stockKey(k, s)] ?? '').trim()
        return cell !== '' && !/^\d{1,6}$/.test(cell)
      }),
    )
    if (bad)
      ctx.addIssue({
        code: 'custom',
        path: ['stock'],
        message: 'Stock must be whole numbers',
      })
  })
export type ProductForm = z.infer<typeof productFormSchema>

export const emptyProductForm: ProductForm = {
  name: '',
  price: '',
  originalPrice: '',
  rating: '',
  sold: '',
  images: [{ url: '' }],
  description: '',
  category: '',
  variants: [],
  size: '',
  colors: [],
  sizes: '',
  stock: {},
}

/** Legacy products store `size` as either a number or a string. */
export function toProductInput(v: ProductForm): ProductInput {
  const sizes = parseSizes(v.sizes)
  const tracked = sizes.length > 0
  const colorRows = tracked ? v.colors.filter((c) => c.name !== '') : []
  const rows =
    colorRows.length > 0 ? colorRows : [{ key: NO_COLOR_KEY, name: '', hex: '' }]
  const skus = tracked
    ? rows.flatMap((c) =>
        sizes.map((size) => ({
          ...(c.name !== '' && { color: c.name }),
          size,
          stock: Number((v.stock[stockKey(c.key, size)] ?? '').trim() || 0),
        })),
      )
    : []
  return {
    name: v.name,
    price: Number(v.price),
    originalPrice: v.originalPrice === '' ? undefined : Number(v.originalPrice),
    rating: v.rating === '' ? undefined : Number(v.rating),
    sold: v.sold === '' ? undefined : Number(v.sold),
    images: v.images.map((i) => i.url),
    description: v.description || undefined,
    category: v.category.toLowerCase(),
    variants: v.variants.map((x) => x.value).filter(Boolean),
    // a stock table replaces the single size
    ...(tracked
      ? {
          skus,
          ...(colorRows.length > 0 && {
            colors: colorRows.map((c) => ({ name: c.name, hex: c.hex })),
          }),
        }
      : { size: /^\d+(\.\d+)?$/.test(v.size) ? Number(v.size) : v.size }),
  }
}

/** For PATCH: clearing the "original price" field must remove the discount, not leave it untouched. */
export function toProductPatch(v: ProductForm): ProductPatch {
  const input = toProductInput(v)
  return {
    ...input,
    originalPrice: v.originalPrice === '' ? null : Number(v.originalPrice),
    // removing the stock table (or the colours) must clear them, not leave the old ones in place
    colors: input.colors ?? [],
    skus: input.skus ?? [],
  }
}

function stockFields(p: ProductInput): Pick<ProductForm, 'colors' | 'sizes' | 'stock'> {
  const colors = (p.colors ?? []).map((c, i) => ({
    key: `c${i}`,
    name: c.name,
    hex: c.hex,
  }))
  const skus = p.skus ?? []
  const stock: Record<string, string> = {}
  for (const s of skus) {
    const key = colors.find((c) => c.name === s.color)?.key ?? NO_COLOR_KEY
    stock[stockKey(key, s.size)] = String(s.stock)
  }
  return { colors, sizes: [...new Set(skus.map((s) => s.size))].join(', '), stock }
}

export function fromProduct(p: ProductInput): ProductForm {
  return {
    name: p.name,
    price: String(p.price),
    originalPrice: p.originalPrice === undefined ? '' : String(p.originalPrice),
    rating: p.rating === undefined ? '' : String(p.rating),
    sold: p.sold === undefined ? '' : String(p.sold),
    images: p.images.length > 0 ? p.images.map((url) => ({ url })) : [{ url: '' }],
    description: p.description ?? '',
    category: p.category,
    variants: (p.variants ?? []).map((value) => ({ value })),
    size: p.size === undefined ? '' : String(p.size),
    ...stockFields(p),
  }
}

export const emptyToUndefined = (v: string): string | undefined =>
  v === '' ? undefined : v

export { shippingSchema }
export type ShippingForm = z.input<typeof shippingSchema>
