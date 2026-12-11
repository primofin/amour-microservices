import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faBagShopping,
  faBars,
  faHeart,
  faMagnifyingGlass,
  faUser,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { useMe } from '../../hooks/useAuth'
import { useCartCount } from '../../hooks/useCart'
import { useWishlist } from '../../hooks/useWishlist'
import { ANNOUNCEMENT } from '../../lib/config'
import { useUiStore } from '../../state/uiStore'
import './header.scss'

const NAV = [
  { to: '/newin', label: 'New in' },
  { to: '/women', label: 'Women' },
  { to: '/men', label: 'Men' },
  { to: '/kids', label: 'Kids' },
]

function NavList({ onNavigate }: { onNavigate: () => void }) {
  return (
    <ul className="nav__list">
      {NAV.map((item) => (
        <li className="nav__item" key={item.to}>
          <NavLink
            to={item.to}
            className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            onClick={onNavigate}
          >
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

const ANNOUNCE_HEIGHT = 40

const Header = () => {
  const navigate = useNavigate()
  const { data: user } = useMe()
  const cartCount = useCartCount()
  const savedCount = useWishlist().ids.size
  const { navOpen, toggleNav, closeNav } = useUiStore()
  const [searchTerm, setSearchTerm] = useState('')

  const username = user?.google?.name ?? user?.username ?? 'account'
  const accountTo = user ? `/user/${user._id}` : '/auth'

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = searchTerm.trim()
    closeNav()
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/')
  }

  return (
    <header
      className="header"
      style={
        { '--announce-h': `${ANNOUNCEMENT ? ANNOUNCE_HEIGHT : 0}px` } as CSSProperties
      }
    >
      {ANNOUNCEMENT && (
        <div className="announce" style={{ height: ANNOUNCE_HEIGHT }}>
          <p className="announce__text">{ANNOUNCEMENT}</p>
        </div>
      )}
      <div className="header__bar container">
        <button
          type="button"
          className="header__menu"
          onClick={toggleNav}
          aria-label="Toggle menu"
          aria-expanded={navOpen}
        >
          <FontAwesomeIcon icon={navOpen ? faXmark : faBars} aria-hidden="true" />
        </button>
        <nav className="nav nav--desktop" aria-label="Categories">
          <NavList onNavigate={closeNav} />
        </nav>
        <Link to="/" className="header__brand">
          AMOUR
        </Link>
        <div className="header__tools">
          <form className="search" role="search" onSubmit={handleSearch}>
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="search__icon"
              aria-hidden="true"
            />
            <input
              className="search__input"
              type="search"
              placeholder="What are you looking for?"
              name="search"
              aria-label="Search products"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>
          <div className="header__icons">
            <Link
              to={accountTo}
              className="header__icon"
              aria-label={username}
              title={username}
            >
              <FontAwesomeIcon icon={faUser} aria-hidden="true" />
            </Link>
            <Link
              to="/wishlist"
              className="header__icon"
              aria-label={`Saved items${savedCount > 0 ? `, ${savedCount}` : ''}`}
              title="Saved items"
            >
              <FontAwesomeIcon icon={faHeart} aria-hidden="true" />
              {savedCount > 0 && (
                <span className="header__badge" data-testid="saved-count">
                  {savedCount}
                </span>
              )}
            </Link>
            <Link to="/checkout/cart" className="header__icon" aria-label="Bag">
              <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
              <span className="header__badge" data-testid="cart-count">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </div>
      {navOpen && (
        <nav className="nav nav--mobile" aria-label="Menu">
          <NavList onNavigate={closeNav} />
        </nav>
      )}
    </header>
  )
}

export default Header
