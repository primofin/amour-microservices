import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { ProductSort } from '../../api/types'
import { useProducts } from '../../hooks/useProducts'
import { PAGE_SIZE } from '../../lib/config'
import ProductCard from '../ProductCard'
import './productList.scss'

type SortChoice = ProductSort | 'relevance'
const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'sold', label: 'Best selling' },
  { value: 'priceAsc', label: 'Price: Low to High' },
  { value: 'priceDesc', label: 'Price: High to Low' },
]
const isSort = (v: string | null): v is ProductSort => SORTS.some((s) => s.value === v)

interface Props {
  category?: string
  title: string
  text?: string
  /** "page" renders the title as the page's h1; "section" is a quieter h2 on the landing page */
  headingLevel?: 'page' | 'section'
}

export default function ProductList({
  category,
  title,
  text,
  headingLevel = 'page',
}: Props) {
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const q = params.get('q')?.trim() || undefined
  const sortParam = params.get('sort')
  const explicitSort = isSort(sortParam) ? sortParam : undefined
  // with a search term the server ranks by relevance until a sort is chosen
  const sort: SortChoice = explicitSort ?? (q ? 'relevance' : 'newest')
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isLoading, isError, refetch } = useProducts({
    category,
    q,
    sort: explicitSort, // "newest" is the server default without a search, so only explicit choices are sent
    page,
    limit: PAGE_SIZE,
  })
  const topRef = useRef<HTMLElement>(null)

  // Bring the results back into view when the filter or page changes, but not on first load
  // (on the storefront home the hero and rails sit above the list).
  const viewKey = `${category}|${q}|${page}`
  const lastKey = useRef(viewKey)
  useEffect(() => {
    if (lastKey.current === viewKey) return
    lastKey.current = viewKey
    topRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [viewKey])

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  const update = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params)
    mutate(next)
    setParams(next)
  }
  const goTo = (p: number) =>
    update((next) => (p <= 1 ? next.delete('page') : next.set('page', String(p))))
  const chooseSort = (value: SortChoice) =>
    update((next) => {
      if (value === 'relevance') next.delete('sort')
      else next.set('sort', value)
      next.delete('page')
    })
  const clearAll = () =>
    update((next) => {
      next.delete('sort')
      next.delete('page')
    })

  const Heading = headingLevel === 'page' ? 'h1' : 'h2'
  const choices: { value: SortChoice; label: string }[] = q
    ? [{ value: 'relevance', label: 'Relevancy' }, ...SORTS]
    : SORTS

  return (
    <section className={`listing listing--${headingLevel}`} ref={topRef}>
      <header className="listing__head">
        {q ? (
          <h1 className="listing__title product__results">Results for “{q}”</h1>
        ) : (
          <Heading className="listing__title">{title}</Heading>
        )}
        {data && (
          <p className="listing__count">
            {data.total} {data.total === 1 ? 'Product' : 'Products'}
          </p>
        )}
        {text && !q && <p className="listing__text">{text}</p>}
      </header>

      <div className="listing__layout">
        <aside
          className={`listing__side${filtersOpen ? ' is-open' : ''}`}
          aria-label="Filter and sort"
        >
          <div className="listing__side-head">
            <h2 className="listing__side-title">Filter &amp; Sort</h2>
            <button type="button" className="link-underline" onClick={clearAll}>
              Clear All
            </button>
          </div>
          <fieldset className="listing__sort">
            <legend>Sort By</legend>
            {choices.map((c) => (
              <label key={c.value} className="listing__radio">
                <input
                  type="radio"
                  name="sort"
                  value={c.value}
                  checked={sort === c.value}
                  onChange={() => chooseSort(c.value)}
                />
                <span>{c.label}</span>
              </label>
            ))}
          </fieldset>
        </aside>

        <div className="listing__main">
          <button
            type="button"
            className="btn listing__toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            Filter &amp; Sort
          </button>
          {isLoading && <p role="status">Loading…</p>}
          {isError && (
            <p role="alert">
              Could not load products.{' '}
              <button onClick={() => refetch()}>Try again</button>
            </p>
          )}
          {data && data.items.length === 0 && <p role="status">No products found.</p>}
          <div className="product__list">
            {data?.items.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
          {data && pages > 1 && (
            <nav className="product__pager" aria-label="Pagination">
              <button onClick={() => goTo(page - 1)} disabled={page <= 1}>
                Previous
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button onClick={() => goTo(page + 1)} disabled={page >= pages}>
                Next
              </button>
            </nav>
          )}
        </div>
      </div>
    </section>
  )
}
