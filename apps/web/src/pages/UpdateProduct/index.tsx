import { useNavigate, useParams } from 'react-router'
import Page from '../../components/Page'
import ProductForm from '../../components/ProductForm'
import { errorMessage } from '../../components/FormError'
import UserAccountNavigation from '../../components/UserAccountNavigation'
import { useProduct, useUpdateProduct } from '../../hooks/useProducts'
import { fromProduct, toProductInput } from '../../lib/schemas'
import '../UserProfile/userProfile.scss'
import './updateProduct.scss'

export default function UpdateProduct() {
  const { productId = '' } = useParams()
  const navigate = useNavigate()
  const { data: product, isLoading, isError } = useProduct(productId)
  const update = useUpdateProduct(productId)

  return (
    <Page title="Update product" className="profile__wrapper" footer={false}>
      <div className="profile__content">
        <h1>UPDATE PRODUCT</h1>
        <hr />
        <div className="account__container">
          <UserAccountNavigation />
          <div className="account__form-wrapper">
            {isLoading && <p role="status">Loading…</p>}
            {isError && <p role="alert">Product not found</p>}
            {product && (
              <ProductForm
                title="update product"
                submitLabel="Save changes"
                initial={fromProduct(product)}
                pending={update.isPending}
                error={update.isError ? errorMessage(update.error) : null}
                onSubmit={(v) =>
                  update.mutate(toProductInput(v), {
                    onSuccess: () => navigate(`/products/${productId}`),
                  })
                }
              />
            )}
          </div>
        </div>
      </div>
    </Page>
  )
}
