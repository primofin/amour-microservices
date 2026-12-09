import { useState, type FormEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useMe } from '../../hooks/useAuth'
import { useCartCount } from '../../hooks/useCart'
import { useUiStore } from '../../state/uiStore'
import shoppingCart from '../../assets/icons/shopping-cart.svg'
import userProfile from '../../assets/icons/user-profile.svg'
import hamburgerMenu from '../../assets/icons/icons8-menu.svg'
import './header.scss'

const NAV = [
  { to: '/newin', label: 'NEW IN' },
  { to: '/women', label: 'WOMEN' },
  { to: '/men', label: 'MEN' },
  { to: '/kids', label: 'KIDS' },
]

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
    <div className="header">
      <div className="header__title">
        <Link to="/">AMOUR</Link>
      </div>
      <div className={`nav nav--${navOpen}`}>
        <ul className="nav__list">
          {NAV.map((item) => (
            <li className="nav__item" key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  isActive ? 'nav__item__link--active' : undefined
                }
                onClick={closeNav}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
          <li className="nav__item">
            <Link to="#">ABOUT US</Link>
          </li>
        </ul>
      </div>
      <div className="tool">
        <form className="tool__search-container" role="search" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Search.."
            name="search"
            aria-label="Search products"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button type="submit">
            <div className="tool__search-container__text">search</div>
          </button>
        </form>
        <Link to={user ? `/user/${user._id}` : '/auth'} className="tool__link">
          <img
            src={userProfile}
            className="tool__link__img tool__link__img--user"
            alt="user icon"
          />
          <div className="tool__link__text">{username}</div>
        </Link>
        <Link to="/checkout/cart" className="tool__link">
          <span className="tool__link__badge" data-testid="cart-count">
            {cartCount}
          </span>
          <img src={shoppingCart} className="tool__link__img" alt="shopping cart" />
          <div className="tool__link__text">cart</div>
        </Link>
        <button
          className="tool__button"
          onClick={toggleNav}
          aria-label="Toggle menu"
          aria-expanded={navOpen}
        >
          <img src={hamburgerMenu} className="tool__menu" alt="Menu icon" />
        </button>
      </div>
    </div>
  )
}

export default Header
