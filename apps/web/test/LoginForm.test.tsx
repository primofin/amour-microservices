import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginForm from '../src/components/LoginForm'
import { ME_KEY } from '../src/hooks/useAuth'
import { json, mockFetch, renderApp } from './utils'

afterEach(() => vi.unstubAllGlobals())

const user = {
  _id: 'u1',
  username: 'someone',
  email: 's@example.com',
  isAdmin: false,
  isBan: false,
  date: '',
}

describe('LoginForm', () => {
  it('shows validation errors and does not call the API for empty input', async () => {
    const { fn } = mockFetch({})
    renderApp(<LoginForm />)
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
    expect(fn).not.toHaveBeenCalled()
  })

  it('submits identifier and password and stores the user in the cache', async () => {
    const { calls } = mockFetch({ 'POST /api/v1/auth/login': () => json({ user }) })
    const { client } = renderApp(<LoginForm />)
    await userEvent.type(screen.getByLabelText(/username or email/i), 'someone')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'secret-password')
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    await waitFor(() => expect(client.getQueryData(ME_KEY)).toEqual(user))
    expect(calls[0]?.body).toEqual({ identifier: 'someone', password: 'secret-password' })
  })

  it('shows the server error message when credentials are wrong', async () => {
    mockFetch({
      'POST /api/v1/auth/login': () =>
        json(
          {
            error: {
              code: 'unauthorized',
              message: 'Invalid username/email or password',
            },
          },
          401,
        ),
    })
    renderApp(<LoginForm />)
    await userEvent.type(screen.getByLabelText(/username or email/i), 'someone')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid username/email or password',
    )
  })

  it('links to Google sign-in on the same origin and to password recovery', () => {
    mockFetch({})
    renderApp(<LoginForm />)
    expect(screen.getByRole('link', { name: /login/i })).toHaveAttribute(
      'href',
      '/api/v1/auth/google',
    )
    expect(screen.getByRole('link', { name: /forgot my password/i })).toHaveAttribute(
      'href',
      '/auth/forgot-password',
    )
  })
})
