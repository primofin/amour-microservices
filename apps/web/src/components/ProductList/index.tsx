import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useProducts } from '../../hooks/useProducts'
import { PAGE_SIZE } from '../../lib/config'
import ProductCard from '../ProductCard'
import './productList.scss'

export default function ProductList({ category }: { category?: string }) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() || undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isLoading, isError, refetch } = useProducts({
    category,
    q,
    page,
    limit: PAGE_SIZE,
  })
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    topRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [category, q, page])

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  const goTo = (p: number) => {
    const next = new URLSearchParams(params)
    if (p <= 1) next.delete('page')
    else next.set('page', String(p))
    setParams(next)
  }

  return (
    <div ref={topRef}>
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
    </div>
  )
}
