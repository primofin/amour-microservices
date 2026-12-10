import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import type { ProductSort } from '../../api/types'
import { useProducts } from '../../hooks/useProducts'
import { PAGE_SIZE } from '../../lib/config'
import ProductCard from '../ProductCard'
import './productList.scss'

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: 'Latest' },
  { value: 'sold', label: 'Top sales' },
  { value: 'priceAsc', label: 'Price: low to high' },
  { value: 'priceDesc', label: 'Price: high to low' },
]
const isSort = (v: string | null): v is ProductSort => SORTS.some((s) => s.value === v)

export default function ProductList({ category }: { category?: string }) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() || undefined
  const sortParam = params.get('sort')
  const sort: ProductSort = isSort(sortParam) ? sortParam : 'newest'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isLoading, isError, refetch } = useProducts({
    category,
    q,
    // "newest" is the server default (relevance when searching), so only send explicit choices
    sort: isSort(sortParam) ? sortParam : undefined,
    page,
    limit: PAGE_SIZE,
  })
  const topRef = useRef<HTMLDivElement>(null)

  // Bring the results back into view when the filter or page changes, but not on first load
  // (on the storefront home the banner and categories sit above the list).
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
  const setSort = (value: ProductSort) =>
    update((next) => {
      next.set('sort', value)
      next.delete('page')
    })

  return (
    <section className="listing" ref={topRef}>
      <div className="listing__sort" role="group" aria-label="Sort products">
        <span className="listing__sort-label">Sort by</span>
        {SORTS.map((s) => (
          <button
            key={s.value}
            type="button"
            className={`listing__sort-btn${sort === s.value ? ' is-active' : ''}`}
            aria-pressed={sort === s.value}
            onClick={() => setSort(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {q && (
        <h2 className="product__results">
          Results for “{q}”{data ? ` (${data.total})` : ''}
        </h2>
      )}
      {isLoading && <p role="status">Loading…</p>}
      {isError && (
        <p role="alert">
          Could not load products. <button onClick={() => refetch()}>Try again</button>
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
    </section>
  )
}
