import { useState, type FormEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faBars,
  faCartShopping,
  faMagnifyingGlass,
  faUser,
} from '@fortawesome/free-solid-svg-icons'
import { useMe } from '../../hooks/useAuth'
import { useCartCount } from '../../hooks/useCart'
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
      <li className="nav__item">
        <Link to="#">About us</Link>
      </li>
    </ul>
  )
}

const Header = () => {
  const navigate = useNavigate()
  const { data: user } = useMe()
  const cartCount = useCartCount()
  const { navOpen, toggleNav, closeNav } = useUiStore()
  const [searchTerm, setSearchTerm] = useState('')

  const username = user?.google?.name ?? user?.username ?? 'account'

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = searchTerm.trim()
    closeNav()
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/')
  }

  return (
    <header className="header">
      <div className="container">
        <div className="header__strip">
          <nav className="nav" aria-label="Categories">
            <NavList onNavigate={closeNav} />
          </nav>
          <Link to={user ? `/user/${user._id}` : '/auth'} className="tool__account">
            <FontAwesomeIcon icon={faUser} aria-hidden="true" />
            <span>{user ? username : 'Log in / Sign up'}</span>
          </Link>
        </div>
        <div className="header__main">
          <div className="header__title">
            <Link to="/">AMOUR</Link>
          </div>
          <form className="search" role="search" onSubmit={handleSearch}>
            <input
              className="search__input"
              type="text"
              placeholder="Search for products"
              name="search"
              aria-label="Search products"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button className="search__button" type="submit" aria-label="Search">
              <FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" />
            </button>
          </form>
          <div className="tool">
            <Link to="/checkout/cart" className="tool__cart" aria-label="Cart">
              <FontAwesomeIcon icon={faCartShopping} aria-hidden="true" />
              <span className="tool__badge" data-testid="cart-count">
                {cartCount}
              </span>
            </Link>
            <button
              className="tool__menu"
              onClick={toggleNav}
              aria-label="Toggle menu"
              aria-expanded={navOpen}
            >
              <FontAwesomeIcon icon={faBars} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      {navOpen && (
        <nav className="nav nav--mobile" aria-label="Menu">
          <NavList onNavigate={closeNav} />
          <ul className="nav__list">
            <li className="nav__item">
              <Link to={user ? `/user/${user._id}` : '/auth'} onClick={closeNav}>
                {user ? username : 'Log in / Sign up'}
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  )
}

export default Header
