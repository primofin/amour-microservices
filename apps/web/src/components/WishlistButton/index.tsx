import { useLocation, useNavigate } from 'react-router'
import { useMe } from '../../hooks/useAuth'
import { useToggleWishlist, useWishlist } from '../../hooks/useWishlist'
import './wishlistButton.scss'

/** Heart that saves a product to the wishlist. Guests are sent to log in first. */
export default function WishlistButton({
  productId,
  productName,
  className = '',
}: {
  productId: string
  productName: string
  className?: string
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { data: user } = useMe()
  const { ids } = useWishlist()
  const toggle = useToggleWishlist()
  const saved = ids.has(productId)

  const click = () => {
    if (!user) {
      navigate('/auth', { state: { from: location.pathname } })
      return
    }
    toggle.mutate({ productId, saved })
  }

  return (
    <button
      type="button"
      className={`wish${saved ? ' is-saved' : ''} ${className}`}
      aria-pressed={saved}
      aria-label={`${saved ? 'Remove' : 'Save'} ${productName} ${saved ? 'from' : 'to'} wishlist`}
      disabled={toggle.isPending}
      onClick={click}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 2.7 4.5 6.4 4.5c2 0 3.5 1 4.3 2.4l1.3 2 1.3-2c.8-1.4 2.3-2.4 4.3-2.4 3.7 0 5.5 3.8 4 7.2C19.5 16.4 12 21 12 21z" />
      </svg>
    </button>
  )
}
