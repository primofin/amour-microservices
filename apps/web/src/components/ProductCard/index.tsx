import { Link } from 'react-router'
import type { Product } from '../../api/types'
import './productCard.scss'

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product__wrapper">
      <figure>
        <Link to={`/products/${product._id}`}>
          <img className="product__photo" src={product.images[0]} alt={product.name} />
        </Link>
        <figcaption className="product__name">{product.name}</figcaption>
        <section>
          <p className="product__price">{product.price} €</p>
        </section>
      </figure>
    </article>
  )
}
