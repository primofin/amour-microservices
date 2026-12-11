import { NavLink, useNavigate } from 'react-router'
import { useLogout, useMe } from '../../hooks/useAuth'
import './userAccountNavigation.scss'

const active = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? 'account__navigation__link account__navigation__link--active'
    : 'account__navigation__link'

export default function UserAccountNavigation() {
  const navigate = useNavigate()
  const { data: user } = useMe()
  const logout = useLogout()

  const handleSignOut = () => logout.mutate(undefined, { onSettled: () => navigate('/') })

  return (
    <nav className="account__navigation">
      <ul className="account__navigation__list">
        <li className="account__navigation__item">
          <NavLink to={`/user/${user?._id}`} end className={active}>
            my data
          </NavLink>
        </li>
        {user?.isAdmin && (
          <li className="account__navigation__item">
            <NavLink to="/admin/addnewproduct" className={active}>
              Add new product
            </NavLink>
          </li>
        )}
        {user?.isAdmin && (
          <li className="account__navigation__item">
            <NavLink to="/admin/orders" className={active}>
              All orders
            </NavLink>
          </li>
        )}
        <li className="account__navigation__item">
          <NavLink to="/orders" className={active}>
            my orders
          </NavLink>
        </li>
        <li className="account__navigation__item">
          <NavLink to="/wishlist" className={active}>
            saved
          </NavLink>
        </li>
        <li className="account__navigation__item">
          <NavLink to="#" className="account__navigation__link">
            my returns
          </NavLink>
        </li>
        <li className="account__navigation__item">
          <NavLink to="#" className="account__navigation__link">
            invoice data
          </NavLink>
        </li>
        <li className="account__navigation__item">
          <button
            className="account__navigation__btn"
            onClick={handleSignOut}
            disabled={logout.isPending}
          >
            sign out
          </button>
        </li>
      </ul>
    </nav>
  )
}
