import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProductList from '../src/components/ProductList'
import { json, mockFetch, product, renderApp } from './utils'

afterEach(() => vi.unstubAllGlobals())

const page = (items: ReturnType<typeof product>[], total = items.length, p = 1) =>
  json({ items, total, page: p, limit: 12 })

describe('ProductList', () => {
  it('renders products from the API with links to their pages', async () => {
    mockFetch({ 'GET /api/v1/products': () => page([product(1), product(2)]) })
    renderApp(<ProductList title="Test" />)
    expect(await screen.findByText('Product 1')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Product 2' })).toHaveAttribute(
      'href',
      `/products/${product(2)._id}`,
    )
    expect(screen.getByText('€20.00')).toBeInTheDocument()
  })

  it('passes the category and the search term to the server', async () => {
    const { calls } = mockFetch({ 'GET /api/v1/products': () => page([product(1)]) })
    renderApp(<ProductList category="men" title="Men" />, { route: '/?q=shirt' })
    await screen.findByText('Product 1')
    expect(calls[0]?.url.searchParams.get('category')).toBe('men')
    expect(calls[0]?.url.searchParams.get('q')).toBe('shirt')
    expect(screen.getByText(/results for/i)).toHaveTextContent('shirt')
  })

  it('sends the chosen sort to the server and checks the active option', async () => {
    const { calls } = mockFetch({ 'GET /api/v1/products': () => page([product(1)]) })
    renderApp(<ProductList title="Test" />, { route: '/?page=2' })
    await screen.findByText('Product 1')
    expect(calls[0]?.url.searchParams.has('sort')).toBe(false) // server default
    expect(screen.getByRole('radio', { name: 'Newest' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Best selling' }))
    await waitFor(() => expect(calls.at(-1)!.url.searchParams.get('sort')).toBe('sold'))
    expect(calls.at(-1)!.url.searchParams.get('page')).toBe('1') // changing the sort goes back to page 1
    expect(screen.getByRole('radio', { name: 'Best selling' })).toBeChecked()
  })

  it('scrolls to the results only when the page changes, not on first load', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    mockFetch({
      'GET /api/v1/products': () => page([product(1)], 30), // 3 pages of 12
    })
    renderApp(<ProductList title="Test" />)
    await screen.findByText('Product 1')
    expect(scrollIntoView).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    // @ts-expect-error restore jsdom's lack of scrollIntoView for other tests
    delete Element.prototype.scrollIntoView
  })

  it('shows an empty state', async () => {
    mockFetch({ 'GET /api/v1/products': () => page([]) })
    renderApp(<ProductList title="Test" />)
    expect(await screen.findByText('No products found.')).toBeInTheDocument()
  })

  it('shows an error with a working retry instead of failing silently', async () => {
    let attempt = 0
    mockFetch({
      'GET /api/v1/products': () =>
        ++attempt === 1
          ? json({ error: { code: 'internal_error', message: 'boom' } }, 500)
          : page([product(1)]),
    })
    renderApp(<ProductList title="Test" />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load products/i)
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('Product 1')).toBeInTheDocument()
  })

  it('paginates with the page query parameter', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/products': (url) =>
        page(
          [product(Number(url.searchParams.get('page')))],
          30,
          Number(url.searchParams.get('page')),
        ),
    })
    renderApp(<ProductList title="Test" />)
    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Product 2')).toBeInTheDocument()
    const lastList = calls.filter((c) => c.url.pathname === '/api/v1/products').at(-1)
    expect(lastList?.url.searchParams.get('page')).toBe('2')
  })
})
