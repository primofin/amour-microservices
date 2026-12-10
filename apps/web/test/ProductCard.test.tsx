import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import ProductCard from '../src/components/ProductCard'
import { product, renderApp } from './utils'

describe('ProductCard', () => {
  it('shows price, struck-through original price, discount badge, rating and sold', () => {
    renderApp(
      <ProductCard
        product={product(1, { price: 8, originalPrice: 10, rating: 4.56, sold: 1240 })}
      />,
    )
    expect(screen.getByText('€8.00')).toBeInTheDocument()
    expect(screen.getByText('€10.00').tagName).toBe('S')
    expect(screen.getByText('-20%')).toBeInTheDocument()
    expect(screen.getByText('4.6')).toBeInTheDocument()
  })

  it('stays clean for legacy products without discount, rating or sales', () => {
    renderApp(<ProductCard product={product(2)} />)
    expect(screen.getByText('€20.00')).toBeInTheDocument()
    expect(screen.queryByText(/%/)).toBeNull()
    expect(screen.queryByText(/Best seller/)).toBeNull()
    expect(document.querySelector('.product__original')).toBeNull()
  })

  it('does not show a badge when the "original" price is not higher', () => {
    renderApp(<ProductCard product={product(1, { price: 10, originalPrice: 10 })} />)
    expect(screen.queryByText(/%/)).toBeNull()
  })

  it('tags big sellers that are not discounted', () => {
    renderApp(<ProductCard product={product(1, { sold: 5000 })} />)
    expect(screen.getByText('Best seller')).toBeInTheDocument()
  })

  it('links the product photo to its page', () => {
    renderApp(<ProductCard product={product(3)} />)
    expect(screen.getByRole('link', { name: 'Product 3' })).toHaveAttribute(
      'href',
      `/products/${product(3)._id}`,
    )
  })

  it('shows colour swatches, capped with a +N counter', () => {
    const colors = ['Black', 'Sand', 'Navy', 'Olive', 'Grey', 'Red', 'Pink'].map(
      (name) => ({
        name,
        hex: '#123456',
      }),
    )
    renderApp(<ProductCard product={product(1, { colors })} />)
    expect(screen.getByRole('list', { name: 'Colours' }).children).toHaveLength(6) // 5 swatches + "+2"
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('tags a product with no stock left as sold out, ahead of any discount', () => {
    renderApp(
      <ProductCard
        product={product(1, {
          originalPrice: 40,
          price: 20,
          size: undefined,
          skus: [{ size: 'M', stock: 0 }],
        })}
      />,
    )
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.queryByText('-50%')).toBeNull()
  })
})
