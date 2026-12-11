import { Link } from 'react-router'
import Page from '../../components/Page'
import ProductCard from '../../components/ProductCard'
import UserAccountNavigation from '../../components/UserAccountNavigation'
import { useWishlist } from '../../hooks/useWishlist'
import '../UserProfile/userProfile.scss'

export default function Wishlist() {
  const { data, isLoading, error } = useWishlist()

  return (
    <Page title="SAVED" className="profile__wrapper" footer={false}>
      <div className="profile__content">
        <h1>SAVED</h1>
        <hr />
        <div className="account__container">
          <UserAccountNavigation />
          <div className="account__form-wrapper">
            {isLoading && <p role="status">Loading…</p>}
            {error != null && <p role="alert">Could not load your saved products.</p>}
            {data && data.items.length === 0 && (
              <p>
                Nothing saved yet. Tap the heart on a product to keep it here.{' '}
                <Link to="/">Keep shopping</Link>
              </p>
            )}
            {data && data.items.length > 0 && (
              <div className="product__list">
                {data.items.map((p) => (
                  <ProductCard key={p._id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Page>
  )
}
