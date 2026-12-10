import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faChildReaching,
  faFire,
  faPerson,
  faPersonDress,
  faStar,
} from '@fortawesome/free-solid-svg-icons'
import './categoryGrid.scss'

const CATEGORIES = [
  { to: '/newin', label: 'New in', icon: faStar },
  { to: '/women', label: 'Women', icon: faPersonDress },
  { to: '/men', label: 'Men', icon: faPerson },
  { to: '/kids', label: 'Kids', icon: faChildReaching },
  { to: '/?sort=sold', label: 'Top sales', icon: faFire },
]

/** Round-icon shortcut row under the banner. */
export default function CategoryGrid() {
  return (
    <section className="categories" aria-labelledby="categories-title">
      <h2 id="categories-title" className="categories__title">
        Categories
      </h2>
      <ul className="categories__list">
        {CATEGORIES.map((c) => (
          <li key={c.label}>
            <Link to={c.to} className="categories__item">
              <span className="categories__icon">
                <FontAwesomeIcon icon={c.icon} aria-hidden="true" />
              </span>
              <span className="categories__label">{c.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
