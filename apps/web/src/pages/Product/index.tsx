import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faLongArrowAltLeft } from '@fortawesome/free-solid-svg-icons'
import Page from '../../components/Page'
import { useMe } from '../../hooks/useAuth'
import { useCartView } from '../../hooks/useCart'
import { useDeleteProduct, useProduct } from '../../hooks/useProducts'
import { isStatus } from '../../api/http'
import './product.scss'

export default function Product() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { data: user } = useMe()
  const { data: product, isLoading, error } = useProduct(productId)
  const cart = useCartView()
  const del = useDeleteProduct()
  const [added, setAdded] = useState(false)
  const [confirming, setConfirming] = useState(false)

  if (isLoading)
    return (
      <Page title="AMOUR">
        <p role="status">Loading…</p>
      </Page>
    )
  if (!product) {
    return (
      <Page title="Product not found">
        <p role="alert">
          {isStatus(error, 404) ? 'Product not found' : 'Could not load this product.'}
        </p>
      </Page>
    )
  }

  const handleAdd = () => {
    cart.add(product._id)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 2000)
  }

  return (
    <Page title={`${product.name} | AMOUR`}>
      <button className="back-btn" onClick={() => navigate(-1)} aria-label="Go back">
        <FontAwesomeIcon icon={faLongArrowAltLeft} />
      </button>
      <section className="product__container">
        <div className="product__img__container">
          <img src={product.images[0]} alt={product.name} />
        </div>
        <div className="product__info__container">
          <h2 className="product__info__name">{product.name}</h2>
          <h3 className="product__info__label">Price:</h3>
          <p>{product.price} €</p>
          <h3 className="product__info__label">Size:</h3>
          <p>{product.size}</p>
          <h3 className="product__info__label">Description:</h3>
          <p>{product.description}</p>
          {product.variants && product.variants.length > 0 && (
            <>
              <h3 className="product__info__label">Variants:</h3>
              {product.variants.map((variant) => (
                <div key={variant}>#{variant}</div>
              ))}
            </>
          )}
          <button onClick={handleAdd} className="product__add-btn">
            {added ? 'Added ✓' : 'Add to shopping bag'}
          </button>
          <div className="product__info__sub">
            <span className="product__span">&#10003;</span>Free delivery to store
          </div>
          <div className="product__info__sub">
            <span className="product__span">&#10003;</span>Material and care
          </div>
          {user?.isAdmin && (
            <div className="product__settings">
              <Link
                to={`/products/update/${product._id}`}
                className="product__settings__update"
              >
                Update the product info
              </Link>
              {confirming ? (
                <button
                  className="product__settings__delete"
                  disabled={del.isPending}
                  onClick={() =>
                    del.mutate(product._id, { onSuccess: () => navigate('/') })
                  }
                >
                  Confirm: delete permanently
                </button>
              ) : (
                <button
                  className="product__settings__delete"
                  onClick={() => setConfirming(true)}
                >
                  Delete this product
                </button>
              )}
              {del.isError && <p role="alert">Could not delete the product.</p>}
            </div>
          )}
        </div>
      </section>
    </Page>
  )
}
