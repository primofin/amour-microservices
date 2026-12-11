import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import ProductCard from '../src/components/ProductCard'
import Header from '../src/components/Header'
import Wishlist from '../src/pages/Wishlist'
import { json, mockFetch, product, renderApp, unauthenticated } from './utils'

afterEach(() => vi.unstubAllGlobals())

const dress = product(1, { name: 'Dress' })
const me = () =>
  json({
    user: { _id: 'u1', username: 'anna', email: 'a@b.c', isAdmin: false, isBan: false },
  })

describe('wishlist', () => {
  it('sends guests to log in when they tap the heart', async () => {
    mockFetch({ 'GET /api/v1/auth/me': unauthenticated })
    renderApp(
      <Routes>
        <Route path="/" element={<ProductCard product={dress} />} />
        <Route path="/auth" element={<p>login page</p>} />
      </Routes>,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Save Dress to wishlist' }),
    )
    expect(await screen.findByText('login page')).toBeInTheDocument()
  })

  it('saves a product, shows it as saved, and removes it again', async () => {
    let saved: object[] = []
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': me,
      'GET /api/v1/wishlist': () => json({ items: saved, total: saved.length }),
      [`PUT /api/v1/wishlist/${dress._id}`]: () => {
        saved = [dress]
        return new Response(null, { status: 204 })
      },
      [`DELETE /api/v1/wishlist/${dress._id}`]: () => {
        saved = []
        return new Response(null, { status: 204 })
      },
    })
    renderApp(<ProductCard product={dress} />)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Save Dress to wishlist' }),
    )
    const remove = await screen.findByRole('button', {
      name: 'Remove Dress from wishlist',
    })
    expect(remove).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(remove)
    expect(
      await screen.findByRole('button', { name: 'Save Dress to wishlist' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(calls.map((c) => c.method).filter((m) => m !== 'GET')).toEqual([
      'PUT',
      'DELETE',
    ])
  })

  it('lists the saved products on the Saved page', async () => {
    mockFetch({
      'GET /api/v1/auth/me': me,
      'GET /api/v1/wishlist': () => json({ items: [dress], total: 1 }),
    })
    renderApp(<Wishlist />)
    expect(await screen.findByRole('link', { name: 'Dress' })).toBeInTheDocument()
  })

  it('says so when nothing is saved', async () => {
    mockFetch({
      'GET /api/v1/auth/me': me,
      'GET /api/v1/wishlist': () => json({ items: [], total: 0 }),
    })
    renderApp(<Wishlist />)
    expect(await screen.findByText(/Nothing saved yet/)).toBeInTheDocument()
  })

  it('shows the saved count in the header, linking to the Saved page', async () => {
    mockFetch({
      'GET /api/v1/auth/me': me,
      'GET /api/v1/wishlist': () => json({ items: [dress], total: 1 }),
    })
    renderApp(<Header />)
    const link = await screen.findByRole('link', { name: 'Saved items, 1' })
    expect(link).toHaveAttribute('href', '/wishlist')
    expect(screen.getByTestId('saved-count')).toHaveTextContent('1')
  })

  it('has no count for guests but still links to the Saved page', async () => {
    mockFetch({ 'GET /api/v1/auth/me': unauthenticated })
    renderApp(<Header />)
    expect(await screen.findByRole('link', { name: 'Saved items' })).toHaveAttribute(
      'href',
      '/wishlist',
    )
    expect(screen.queryByTestId('saved-count')).not.toBeInTheDocument()
  })
})
