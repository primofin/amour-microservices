import { Link } from 'react-router'
import { CATEGORY_TILES } from '../../lib/config'
import './categoryTiles.scss'

/** Three large shop-by-category tiles. */
export default function CategoryTiles() {
  return (
    <section className="tiles" aria-label="Shop by category">
      {CATEGORY_TILES.map((tile) => (
        <Link key={tile.label} to={tile.to} className="tile">
          <img className="tile__image" src={tile.image} alt="" loading="lazy" />
          <span className="tile__title">{tile.label}</span>
          <span className="btn btn--light tile__cta">
            Shop {tile.label.toLowerCase()}
          </span>
        </Link>
      ))}
    </section>
  )
}
