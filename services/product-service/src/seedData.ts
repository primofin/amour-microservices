import { PHOTO_CREDITS } from '@amour/common/credits'
import { variantsFor } from './seedVariants.js'
import type { ProductInput } from './types.js'

/**
 * Demo catalogue for development. Names are the idempotency key (see seed.ts), so renaming an entry
 * adds a new product instead of updating the old one. Products listed in PHOTO_CREDITS use real
 * photos; the rest use neutral placeholders (picsum.photos), which are not pictures of the clothes.
 */

/** Real photos (see PHOTO_CREDITS) when we have them, placeholders otherwise. */
export const realPhotos = (slug: string): string[] | undefined =>
  PHOTO_CREDITS[slug]?.photos.map((p) => p.url)

const photos = (slug: string, n = 3): string[] =>
  realPhotos(slug) ??
  Array.from(
    { length: n },
    (_, i) => `https://picsum.photos/seed/amour-${slug}-${i + 1}/800/800`,
  )

type Extra = Pick<ProductInput, 'originalPrice' | 'rating' | 'sold' | 'variants'>
const item = (
  slug: string,
  name: string,
  category: 'women' | 'men' | 'kids',
  price: number,
  size: string | number,
  description: string,
  extra: Extra,
  images = 3,
): ProductInput => {
  const variants = variantsFor(slug)
  return {
    name,
    category,
    price,
    // a stock table replaces the single size
    ...(variants ? variants : { size }),
    description,
    images: photos(slug, images),
    ...extra,
  }
}

export const women: ProductInput[] = [
  item(
    'linen-dress',
    'Linen summer dress',
    'women',
    59.9,
    'M',
    'Light linen dress for warm days.',
    { originalPrice: 79.9, rating: 4.8, sold: 1240, variants: ['summer', 'linen'] },
  ),
  item('wool-coat', 'Wool winter coat', 'women', 149, 'L', 'Warm tailored wool coat.', {
    originalPrice: 199,
    rating: 4.6,
    sold: 386,
    variants: ['winter', 'wool'],
  }),
  item(
    'silk-blouse',
    'Silk blouse',
    'women',
    64.9,
    'S',
    'Smooth washed silk blouse with a relaxed fit and mother-of-pearl buttons.',
    { originalPrice: 89, rating: 4.7, sold: 512, variants: ['silk', 'formal'] },
  ),
  item(
    'highwaist-jeans',
    'High-waist jeans',
    'women',
    54.9,
    'M',
    'Straight-leg jeans in stretch denim that holds its shape.',
    { rating: 4.5, sold: 2310, variants: ['denim', 'casual'] },
  ),
  item(
    'knit-cardigan',
    'Knit cardigan',
    'women',
    49,
    'M',
    'Chunky organic-cotton cardigan with deep pockets.',
    { originalPrice: 65, rating: 4.4, sold: 740, variants: ['knit', 'cotton', 'autumn'] },
  ),
  item(
    'midi-skirt',
    'Pleated midi skirt',
    'women',
    42,
    'S',
    'Flowing pleated skirt that moves with you.',
    { rating: 4.3, sold: 428, variants: ['summer', 'formal'] },
  ),
  item(
    'trench-coat',
    'Classic trench coat',
    'women',
    129,
    'L',
    'Water-repellent cotton gabardine with a removable belt.',
    { originalPrice: 169, rating: 4.9, sold: 295, variants: ['spring', 'rain'] },
  ),
  item(
    'yoga-leggings',
    'Cotton yoga leggings',
    'women',
    29.9,
    'M',
    'Soft four-way-stretch leggings for yoga and every day.',
    { originalPrice: 39.9, rating: 4.6, sold: 3980, variants: ['sport', 'cotton'] },
  ),
  item(
    'wrap-dress',
    'Floral wrap dress',
    'women',
    69,
    'M',
    'Wrap dress in a recycled-viscose floral print.',
    { rating: 4.5, sold: 905, variants: ['summer', 'floral'] },
  ),
  item(
    'cashmere-scarf',
    'Cashmere scarf',
    'women',
    39,
    'One size',
    'Generous, featherlight scarf in pure cashmere.',
    { originalPrice: 55, rating: 4.8, sold: 1560, variants: ['winter', 'cashmere'] },
  ),
  item(
    'quilted-vest',
    'Quilted vest',
    'women',
    59,
    'L',
    'Lightweight padded vest for layering.',
    { rating: 4.2, sold: 187, variants: ['autumn', 'casual'] },
  ),
  item(
    'canvas-tote',
    'Canvas tote bag',
    'women',
    24.5,
    'One size',
    'Sturdy organic-canvas tote with an inside zip pocket.',
    { originalPrice: 30, rating: 4.7, sold: 2740, variants: ['cotton', 'everyday'] },
    2,
  ),
]

export const men: ProductInput[] = [
  item('slim-chinos', 'Slim fit chinos', 'men', 49.5, 32, 'Everyday stretch chinos.', {
    rating: 4.4,
    sold: 2150,
    variants: ['casual'],
  }),
  item('oxford-shirt', 'Oxford shirt', 'men', 39, 'M', 'Classic cotton oxford shirt.', {
    originalPrice: 52,
    rating: 4.7,
    sold: 860,
    variants: ['formal', 'cotton'],
  }),
  item(
    'denim-jacket',
    'Denim jacket',
    'men',
    89,
    'L',
    'Rigid selvedge-style denim jacket that softens with wear.',
    { originalPrice: 119, rating: 4.6, sold: 634, variants: ['denim', 'casual'] },
  ),
  item(
    'merino-sweater',
    'Merino crew sweater',
    'men',
    69,
    'L',
    'Fine-gauge merino wool, warm without the bulk.',
    { rating: 4.8, sold: 1120, variants: ['winter', 'wool'] },
  ),
  item(
    'leather-belt',
    'Leather belt',
    'men',
    29,
    90,
    'Full-grain leather belt with a brushed steel buckle.',
    { rating: 4.5, sold: 3050, variants: ['leather', 'formal'] },
    2,
  ),
  item(
    'cotton-polo',
    'Cotton polo',
    'men',
    27.9,
    'M',
    'Breathable piqué polo with a two-button placket.',
    { originalPrice: 34.9, rating: 4.3, sold: 2890, variants: ['summer', 'cotton'] },
  ),
  item(
    'wool-blazer',
    'Wool blazer',
    'men',
    159,
    'L',
    'Half-lined blazer in a wool-blend with a soft shoulder.',
    { originalPrice: 219, rating: 4.7, sold: 142, variants: ['formal', 'wool'] },
  ),
  item(
    'cargo-shorts',
    'Cargo shorts',
    'men',
    34.9,
    32,
    'Relaxed-fit cotton twill shorts with six pockets.',
    { originalPrice: 44.9, rating: 4.1, sold: 976, variants: ['summer', 'casual'] },
  ),
  item(
    'hooded-sweatshirt',
    'Hooded sweatshirt',
    'men',
    44,
    'L',
    'Heavyweight brushed-back fleece hoodie.',
    { rating: 4.6, sold: 3720, variants: ['casual', 'cotton', 'autumn'] },
  ),
  item(
    'straight-jeans',
    'Straight-leg jeans',
    'men',
    59.9,
    34,
    'Mid-rise straight jeans in durable organic denim.',
    { rating: 4.4, sold: 1895, variants: ['denim', 'casual'] },
  ),
  item(
    'puffer-jacket',
    'Down puffer jacket',
    'men',
    139,
    'L',
    'Responsibly sourced down, packs into its own pocket.',
    { originalPrice: 189, rating: 4.8, sold: 458, variants: ['winter', 'down'] },
  ),
  item(
    'running-sneakers',
    'Running sneakers',
    'men',
    79,
    42,
    'Cushioned everyday trainers with a breathable knit upper.',
    { originalPrice: 99, rating: 4.5, sold: 2260, variants: ['sport', 'shoes'] },
  ),
]

export const kids: ProductInput[] = [
  item('rain-jacket', 'Rain jacket', 'kids', 45, 128, 'Waterproof jacket for kids.', {
    rating: 4.9,
    sold: 95,
    variants: ['rain'],
  }),
  item('striped-tee', 'Striped t-shirt', 'kids', 15, 116, 'Soft striped tee.', {
    originalPrice: 25,
    rating: 4.3,
    sold: 3420,
    variants: ['cotton', 'summer'],
  }),
  item(
    'dungarees',
    'Denim dungarees',
    'kids',
    32,
    104,
    'Adjustable straps and roll-up legs that grow with them.',
    { rating: 4.6, sold: 670, variants: ['denim', 'casual'] },
  ),
  item(
    'fleece-hoodie',
    'Fleece hoodie',
    'kids',
    28.9,
    122,
    'Cosy zip-up hoodie in recycled fleece.',
    { originalPrice: 36, rating: 4.7, sold: 1480, variants: ['autumn', 'fleece'] },
  ),
  item(
    'rain-boots',
    'Waterproof boots',
    'kids',
    39,
    30,
    'Easy pull-on rubber boots with a grippy sole.',
    { rating: 4.8, sold: 812, variants: ['rain', 'shoes'] },
    2,
  ),
  item(
    'pyjama-set',
    'Cotton pyjama set',
    'kids',
    22,
    110,
    'Two-piece organic-cotton pyjamas, tag-free for comfort.',
    { rating: 4.5, sold: 2105, variants: ['cotton', 'sleepwear'] },
  ),
  item(
    'kids-puffer',
    'Kids puffer jacket',
    'kids',
    59,
    128,
    'Warm, light and water-repellent, with reflective details.',
    { originalPrice: 79, rating: 4.7, sold: 389, variants: ['winter'] },
  ),
  item(
    'hat-mitten-set',
    'Knitted hat and mitten set',
    'kids',
    17.5,
    'One size',
    'Soft knitted set with a fleece lining.',
    { rating: 4.4, sold: 1760, variants: ['winter', 'wool'] },
    2,
  ),
  item(
    'kids-shorts',
    'Summer shorts',
    'kids',
    14.9,
    110,
    'Lightweight cotton shorts with an elastic waist.',
    { originalPrice: 19.9, rating: 4.2, sold: 2630, variants: ['summer', 'cotton'] },
  ),
  item(
    'kids-cardigan',
    'Wool-blend cardigan',
    'kids',
    29,
    116,
    'Button-through cardigan in a soft wool blend.',
    { rating: 4.5, sold: 301, variants: ['autumn', 'wool'] },
  ),
  item(
    'school-backpack',
    'School backpack',
    'kids',
    34,
    'One size',
    'Padded straps, reflective strips and a roomy main compartment.',
    { originalPrice: 42, rating: 4.6, sold: 1240, variants: ['school', 'everyday'] },
  ),
  item(
    'light-trainers',
    'Light-up trainers',
    'kids',
    36,
    31,
    'Hook-and-loop trainers with soles that light up with every step.',
    { rating: 4.0, sold: 540, variants: ['shoes', 'sport'] },
  ),
]

/** Interleaved (women, men, kids, women, ...) so "Latest" does not show one category at a time. */
export const catalog: ProductInput[] = women.flatMap((w, i) => [w, men[i]!, kids[i]!])
