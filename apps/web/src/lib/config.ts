const vat = Number(import.meta.env.VITE_VAT_RATE ?? '0.01')
export const VAT_RATE = Number.isFinite(vat) && vat >= 0 ? vat : 0.01

export const PAGE_SIZE = 12

/** Placeholder campaign images (the legacy hot-linked retail photos are gone). Replace with your own assets. */
export const CAROUSEL_IMAGES: string[] = [
  'amour-1',
  'amour-2',
  'amour-3',
  'amour-4',
  'amour-5',
  'amour-6',
].map((seed) => `https://picsum.photos/seed/${seed}/1600/400`)
