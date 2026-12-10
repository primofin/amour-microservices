import { useRef } from 'react'
import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import type { ProductSort } from '../../api/types'
import { useProducts } from '../../hooks/useProducts'
import ProductCard from '../ProductCard'
import './productRail.scss'

interface Props {
  title: string
  /** "View all" destination */
  to: string
  sort?: ProductSort
  limit?: number
}

/** A titled, horizontally scrolling row of products with arrow buttons. */
export default function ProductRail({ title, to, sort, limit = 10 }: Props) {
  const { data } = useProducts({ sort, limit })
  const track = useRef<HTMLUListElement>(null)
  const scroll = (dir: 1 | -1) =>
    track.current?.scrollBy({
      left: dir * track.current.clientWidth * 0.8,
      behavior: 'smooth',
    })

  // a failed or empty row simply doesn't render: the page below still works
  if (!data || data.items.length === 0) return null

  return (
    <section className="rail" aria-label={title}>
      <div className="rail__head">
        <h2 className="rail__title">{title}</h2>
        <Link to={to} className="link-underline">
          View all
        </Link>
        <div className="rail__arrows">
          <button
            type="button"
            aria-label={`Previous ${title}`}
            onClick={() => scroll(-1)}
          >
            <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Next ${title}`} onClick={() => scroll(1)}>
            <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul className="rail__track" ref={track}>
        {data.items.map((product) => (
          <li className="rail__item" key={product._id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  )
}
