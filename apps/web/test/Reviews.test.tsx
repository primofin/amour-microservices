import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Reviews from '../src/components/Reviews'
import { json, mockFetch, renderApp, unauthenticated } from './utils'

afterEach(() => vi.unstubAllGlobals())

const id = 'a'.repeat(24)
const page = (items: object[] = []) => ({
  items,
  total: items.length,
  page: 1,
  limit: 5,
  count: items.length,
  average: items.length ? 4 : null,
  distribution: [0, 0, 0, 1, 0],
})
const mine = {
  _id: 'r'.repeat(24),
  productId: id,
  userId: 'u1',
  authorName: 'Anna',
  rating: 4,
  comment: 'Nice fabric',
  date: '2026-01-02T00:00:00.000Z',
}
const me = () =>
  json({
    user: { _id: 'u1', username: 'anna', email: 'a@b.c', isAdmin: false, isBan: false },
  })

describe('Reviews', () => {
  it('shows the summary and asks guests to log in', async () => {
    mockFetch({
      'GET /api/v1/auth/me': unauthenticated,
      [`GET /api/v1/products/${id}/reviews`]: () => json(page([mine])),
    })
    renderApp(<Reviews productId={id} />)
    expect(await screen.findByText('Nice fabric')).toBeInTheDocument()
    expect(screen.getByText('1 review')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send review' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
  })

  it('needs a star rating, then sends the review', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': me,
      [`GET /api/v1/products/${id}/reviews`]: () => json(page()),
      [`PUT /api/v1/products/${id}/reviews`]: () => json(mine),
    })
    renderApp(<Reviews productId={id} />)
    await userEvent.type(await screen.findByLabelText('Your review'), 'Lovely')
    await userEvent.click(screen.getByRole('button', { name: 'Send review' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a star rating')

    await userEvent.click(screen.getByRole('radio', { name: '4 stars' }))
    await userEvent.click(screen.getByRole('button', { name: 'Send review' }))
    expect(await screen.findByRole('status')).toHaveTextContent('review is saved')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      rating: 4,
      comment: 'Lovely',
      authorName: 'anna',
    })
  })

  it('lets the author delete their own review', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': me,
      [`GET /api/v1/products/${id}/reviews`]: () => json(page([mine])),
      [`DELETE /api/v1/products/${id}/reviews/${mine._id}`]: () =>
        new Response(null, { status: 204 }),
    })
    renderApp(<Reviews productId={id} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete my review' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true)
  })
})
