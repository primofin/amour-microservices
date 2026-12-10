const vat = Number(import.meta.env.VITE_VAT_RATE ?? '0.01')
export const VAT_RATE = Number.isFinite(vat) && vat >= 0 ? vat : 0.01

export const PAGE_SIZE = 12

/** Thin strip above the header. Set to '' to hide it. */
export const ANNOUNCEMENT = 'Free delivery to store on every order'

const photo = (seed: string, w: number, h: number) =>
  `https://picsum.photos/seed/amour-${seed}/${w}/${h}`

export interface HeroSlide {
  image: string
  title: string
  text: string
  actions: { label: string; to: string; style: 'light' | 'ghost' }[]
}

/** Home hero. Copy and photos are placeholders: replace them with your own campaign content. */
export const HERO_SLIDES: HeroSlide[] = [
  {
    image: photo('hero-1', 1920, 800),
    title: 'Built for every day',
    text: 'Pieces made to be worn hard, washed often and loved for years.',
    actions: [
      { label: 'Shop new in', to: '/newin', style: 'light' },
      { label: 'Shop top sales', to: '/?sort=sold', style: 'ghost' },
    ],
  },
  {
    image: photo('hero-2', 1920, 800),
    title: 'Layer up for the season',
    text: 'Wool, down and fleece in cuts that keep the cold out.',
    actions: [
      { label: 'Shop women', to: '/women', style: 'light' },
      { label: 'Shop men', to: '/men', style: 'ghost' },
    ],
  },
  {
    image: photo('hero-3', 1920, 800),
    title: 'Small people, big adventures',
    text: 'Tough, soft and ready for puddles.',
    actions: [{ label: 'Shop kids', to: '/kids', style: 'light' }],
  },
]

/** Large category tiles under the product rails. */
export const CATEGORY_TILES = [
  { label: 'Women', to: '/women', image: photo('tile-women', 900, 1100) },
  { label: 'Men', to: '/men', image: photo('tile-men', 900, 1100) },
  { label: 'Kids', to: '/kids', image: photo('tile-kids', 900, 1100) },
]

/** Heading, blurb and breadcrumb label for each listing page. */
export const LISTING_COPY: Record<string, { title: string; text: string }> = {
  women: {
    title: 'Women',
    text: 'Dresses, knitwear and outerwear for every day of the week.',
  },
  men: {
    title: 'Men',
    text: 'Considered essentials, from everyday basics to the layers that last.',
  },
  kids: {
    title: 'Kids',
    text: 'Comfortable, hard-wearing clothes that keep up with them.',
  },
  newin: { title: 'New in', text: 'The latest arrivals, freshest first.' },
  all: { title: 'All products', text: 'Everything in the store.' },
}
