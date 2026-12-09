import { useNavigate } from 'react-router'
import Page from '../../components/Page'
import ProductForm from '../../components/ProductForm'
import { errorMessage } from '../../components/FormError'
import UserAccountNavigation from '../../components/UserAccountNavigation'
import { useCreateProduct } from '../../hooks/useProducts'
import { toProductInput } from '../../lib/schemas'
import '../UserProfile/userProfile.scss'
import './addProduct.scss'

export default function AddProduct() {
  const navigate = useNavigate()
  const create = useCreateProduct()
  return (
    <Page title="Add new product" className="profile__wrapper" footer={false}>
      <div className="profile__content">
        <h1>ADD NEW PRODUCT</h1>
        <hr />
        <div className="account__container">
          <UserAccountNavigation />
          <div className="account__form-wrapper">
            <ProductForm
              title="add new product"
              submitLabel="Add product"
              pending={create.isPending}
              error={create.isError ? errorMessage(create.error) : null}
              onSubmit={(v) =>
                create.mutate(toProductInput(v), {
                  onSuccess: (p) => navigate(`/products/${p._id}`),
                })
              }
            />
          </div>
        </div>
      </div>
    </Page>
  )
}
