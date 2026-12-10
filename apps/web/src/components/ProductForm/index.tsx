import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  NO_COLOR_KEY,
  emptyProductForm,
  parseSizes,
  productFormSchema,
  stockKey,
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
    getValues,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial,
  })
  const images = useFieldArray({ control, name: 'images' })
  const variants = useFieldArray({ control, name: 'variants' })
  const colors = useFieldArray({ control, name: 'colors' })
  const colorValues = useWatch({ control, name: 'colors' })
  const stock = useWatch({ control, name: 'stock' })
  const sizeList = parseSizes(useWatch({ control, name: 'sizes' }))
  // one row per colour, or a single row when the product has no colours
  const stockRows =
    colorValues.length > 0
      ? colorValues.map((c, i) => ({ key: c.key, label: c.name || `Colour ${i + 1}` }))
      : [{ key: NO_COLOR_KEY, label: 'All' }]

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

        <fieldset className="add-product__stock">
          <legend className="form__content__label">
            Colours, sizes and stock (optional)
          </legend>
          <p className="add-product__hint">
            Add sizes to track stock per colour and size. Shoppers then pick a colour and
            size and cannot order more than is in stock. Leave the sizes empty to use the
            single size below.
          </p>
          {colors.fields.map((f, i) => (
            <div key={f.id} className="add-product__color">
              <input
                aria-label={`Colour ${i + 1} name`}
                placeholder="Black"
                className="form__content__input"
                {...register(`colors.${i}.name`)}
              />
              <input
                type="color"
                aria-label={`Colour ${i + 1} swatch`}
                {...register(`colors.${i}.hex`)}
              />
              <button
                type="button"
                aria-label={`Remove colour ${i + 1}`}
                onClick={() => colors.remove(i)}
              >
                ×
              </button>
              <FieldError
                message={
                  errors.colors?.[i]?.name?.message ?? errors.colors?.[i]?.hex?.message
                }
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              colors.append({ key: `c${Date.now()}`, name: '', hex: '#111111' })
            }
          >
            + Add colour
          </button>

          <label htmlFor="sizes" className="form__content__label">
            Sizes, comma separated
          </label>
          <input
            id="sizes"
            placeholder="XS, S, M, L"
            className="form__content__input"
            {...register('sizes')}
          />
          <FieldError message={errors.sizes?.message} />

          {sizeList.length > 0 && (
            <table className="add-product__grid">
              <caption>Units in stock</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="visually-hidden">Colour</span>
                  </th>
                  {sizeList.map((s) => (
                    <th key={s} scope="col">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stockRows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    {sizeList.map((s) => (
                      <td key={s}>
                        <input
                          inputMode="numeric"
                          aria-label={`Stock for ${row.label} ${s}`}
                          placeholder="0"
                          value={stock[stockKey(row.key, s)] ?? ''}
                          onChange={(e) =>
                            setValue(
                              'stock',
                              {
                                ...getValues('stock'),
                                [stockKey(row.key, s)]: e.target.value,
                              },
                              { shouldDirty: true },
                            )
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <FieldError
            message={(errors.stock as { message?: string } | undefined)?.message}
          />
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
