import type { Color, Sku } from './types.js'

/** Colours, sizes and stock for the demo catalogue, by product slug. Stock is deterministic, with a few sold-out sizes. */

const HEX: Record<string, string> = {
  Black: '#111111',
  White: '#f2f2f2',
  Navy: '#1f2a44',
  Sand: '#d8c3a5',
  Olive: '#5b6b3a',
  Grey: '#8a8d91',
  Charcoal: '#3a3d42',
  Burgundy: '#6d1f2f',
  Camel: '#b5833f',
  Denim: '#4a6fa5',
  'Light blue': '#a9c4e0',
  Cream: '#efe6d2',
  Pink: '#e9b8c4',
  Red: '#b3261e',
  Green: '#2e6b4f',
  Brown: '#5a3d2b',
  Yellow: '#e6c34a',
}

const SIZES = {
  clothes: ['XS', 'S', 'M', 'L', 'XL'],
  waist: ['30', '32', '34', '36'],
  shoes: ['40', '41', '42', '43', '44'],
  belt: ['85', '90', '95', '100'],
  kids: ['92', '104', '116', '128'],
  kidsShoes: ['28', '30', '32', '34'],
  one: ['One size'],
}
type Kind = keyof typeof SIZES

const TABLE: Record<string, [Kind, string[]]> = {
  'linen-dress': ['clothes', ['Sand', 'White', 'Olive']],
  'silk-blouse': ['clothes', ['Cream', 'Black', 'Pink']],
  'highwaist-jeans': ['clothes', ['Denim', 'Black']],
  'knit-cardigan': ['clothes', ['Cream', 'Charcoal', 'Burgundy']],
  'midi-skirt': ['clothes', ['Black', 'Camel']],
  'trench-coat': ['clothes', ['Camel', 'Black']],
  'yoga-leggings': ['clothes', ['Black', 'Navy', 'Burgundy']],
  'wrap-dress': ['clothes', ['Burgundy', 'Navy']],
  'cashmere-scarf': ['one', ['Camel', 'Grey', 'Burgundy']],
  'quilted-vest': ['clothes', ['Navy', 'Black', 'Olive']],
  'canvas-tote': ['one', ['Cream', 'Black']],
  'wool-coat': ['clothes', ['Charcoal', 'Camel']],
  'slim-chinos': ['waist', ['Sand', 'Navy', 'Olive']],
  'oxford-shirt': ['clothes', ['White', 'Light blue', 'Navy']],
  'denim-jacket': ['clothes', ['Denim', 'Light blue', 'Black']],
  'merino-sweater': ['clothes', ['Navy', 'Grey', 'Burgundy']],
  'leather-belt': ['belt', ['Black', 'Brown']],
  'cotton-polo': ['clothes', ['White', 'Navy', 'Green']],
  'wool-blazer': ['clothes', ['Charcoal', 'Navy']],
  'cargo-shorts': ['clothes', ['Olive', 'Sand', 'Black']],
  'hooded-sweatshirt': ['clothes', ['Grey', 'Black', 'Navy']],
  'straight-jeans': ['waist', ['Denim', 'Black']],
  'puffer-jacket': ['clothes', ['Black', 'Navy', 'Olive']],
  'running-sneakers': ['shoes', ['White', 'Black', 'Red']],
  'striped-tee': ['kids', ['Navy', 'Red']],
  'rain-jacket': ['kids', ['Yellow', 'Navy']],
  dungarees: ['kids', ['Denim', 'Yellow']],
  'fleece-hoodie': ['kids', ['Pink', 'Navy', 'Grey']],
  'rain-boots': ['kidsShoes', ['Yellow', 'Red', 'Navy']],
  'pyjama-set': ['kids', ['Navy', 'Pink']],
  'kids-puffer': ['kids', ['Red', 'Navy']],
  'hat-mitten-set': ['one', ['Grey', 'Pink']],
  'kids-shorts': ['kids', ['Navy', 'Sand']],
  'kids-cardigan': ['kids', ['Yellow', 'Grey']],
  'school-backpack': ['one', ['Navy', 'Red']],
  'light-trainers': ['kidsShoes', ['White', 'Black']],
}

/** Small stable hash so re-running the seed always produces the same stock. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function variantsFor(slug: string): { colors: Color[]; skus: Sku[] } | undefined {
  const entry = TABLE[slug]
  if (!entry) return undefined
  const [kind, names] = entry
  const colors = names.map((name) => ({ name, hex: HEX[name]! }))
  const skus = colors.flatMap((c) =>
    SIZES[kind].map((size) => {
      const h = hash(`${slug}|${c.name}|${size}`) % 10
      // ~1 in 5 combinations is sold out, 1 in 5 is low, the rest are comfortably in stock
      const stock = h < 2 ? 0 : h < 4 ? (h % 3) + 1 : 6 + (h % 9) * 3
      return { color: c.name, size, stock }
    }),
  )
  // every colour keeps at least one size available
  for (const c of colors) {
    const own = skus.filter((s) => s.color === c.name)
    if (own.every((s) => s.stock === 0)) own[Math.floor(own.length / 2)]!.stock = 7
  }
  return { colors, skus }
}
