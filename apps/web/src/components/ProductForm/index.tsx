import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  emptyProductForm,
  productFormSchema,
  type ProductForm as Values,
} from '../../lib/schemas'
import { FieldError, FormStatus } from '../FormError'
import './productForm.scss'

interface Props {
  title: string
  submitLabel: string
  initial?: Values
  pending: boolean
  error?: string | null
  success?: string | null
  onSubmit: (values: Values) => void
}

/** Shared by the admin create and update pages. */
export default function ProductForm({
  title,
  submitLabel,
  initial = emptyProductForm,
  pending,
  error,
  success,
  onSubmit,
}: Props) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial,
  })
  const images = useFieldArray({ control, name: 'images' })
  const variants = useFieldArray({ control, name: 'variants' })

  return (
    <div className="add-product__form">
      <div className="form__title add-product__form__title">{title}</div>
      <form
        className="form__content add-product__form__content"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <label htmlFor="name" className="form__content__label">
          Product name
        </label>
        <input
          id="name"
          placeholder="V-neck shirt"
          className="form__content__input"
          {...register('name')}
        />
        <FieldError message={errors.name?.message} />

        <label htmlFor="price" className="form__content__label">
          Price (€)
        </label>
        <input
          id="price"
          inputMode="decimal"
          className="form__content__input"
          {...register('price')}
        />
        <FieldError message={errors.price?.message} />

        <label htmlFor="originalPrice" className="form__content__label">
          Original price before discount, € (optional)
        </label>
        <input
          id="originalPrice"
          inputMode="decimal"
          className="form__content__input"
          {...register('originalPrice')}
        />
        <FieldError message={errors.originalPrice?.message} />

        <label htmlFor="rating" className="form__content__label">
          Rating (0-5), optional
        </label>
        <input
          id="rating"
          inputMode="decimal"
          className="form__content__input"
          {...register('rating')}
        />
        <FieldError message={errors.rating?.message} />

        <label htmlFor="sold" className="form__content__label">
          Units sold, optional
        </label>
        <input
          id="sold"
          inputMode="numeric"
          className="form__content__input"
          {...register('sold')}
        />
        <FieldError message={errors.sold?.message} />

        <fieldset>
          <legend className="form__content__label">Images</legend>
          {images.fields.map((f, i) => (
            <div key={f.id}>
              <input
                aria-label={`Image URL ${i + 1}`}
                placeholder="https://…/photo.jpg"
                className="form__content__input add-product__form__imgUrl"
                {...register(`images.${i}.url`)}
              />
              {images.fields.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove image ${i + 1}`}
                  onClick={() => images.remove(i)}
                >
                  ×
                </button>
              )}
              <FieldError message={errors.images?.[i]?.url?.message} />
            </div>
          ))}
          <FieldError message={errors.images?.root?.message ?? errors.images?.message} />
          <button type="button" onClick={() => images.append({ url: '' })}>
            + Add image
          </button>
        </fieldset>

        <label htmlFor="description" className="form__content__label">
          Description
        </label>
        <input
          id="description"
          className="form__content__input"
          {...register('description')}
        />
        <FieldError message={errors.description?.message} />

        <label htmlFor="category" className="form__content__label">
          Category
        </label>
        <input
          id="category"
          placeholder="women, men or kids"
          className="form__content__input"
          {...register('category')}
        />
        <FieldError message={errors.category?.message} />

        <fieldset>
          <legend className="form__content__label">Variants</legend>
          {variants.fields.map((f, i) => (
            <div key={f.id}>
              <input
                aria-label={`Variant ${i + 1}`}
                placeholder="cotton"
                className="form__content__input add-product__form__imgUrl"
                {...register(`variants.${i}.value`)}
              />
              <button
                type="button"
                aria-label={`Remove variant ${i + 1}`}
                onClick={() => variants.remove(i)}
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" onClick={() => variants.append({ value: '' })}>
            + Add variant
          </button>
        </fieldset>

        <label htmlFor="size" className="form__content__label">
          Size
        </label>
        <input
          id="size"
          placeholder="M or 128"
          className="form__content__input"
          {...register('size')}
        />
        <FieldError message={errors.size?.message} />

        <FormStatus error={error} success={success} />
        <button type="submit" className="form__content__submit-btn" disabled={pending}>
          {submitLabel}
        </button>
      </form>
    </div>
  )
}
