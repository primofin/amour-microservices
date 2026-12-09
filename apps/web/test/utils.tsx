import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { Product } from '../src/api/types'

export const product = (n: number, extra: Partial<Product> = {}): Product => ({
  _id: n.toString(16).padStart(24, '0'),
  name: `Product ${n}`,
  price: 10 * n,
  images: [`https://img.test/${n}.jpg`],
  category: 'women',
  size: 'M',
  ...extra,
})

export const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>

/** Routes are matched on `METHOD path` (query ignored), e.g. 'GET /api/v1/products'. */
export function mockFetch(routes: Record<string, Handler>) {
  const calls: { method: string; url: URL; body?: unknown }[] = []
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost')
    const method = (init.method ?? 'GET').toUpperCase()
    calls.push({
      method,
      url,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    })
    const handler = routes[`${method} ${url.pathname}`]
    if (!handler)
      return json(
        {
          error: { code: 'not_found', message: `no mock for ${method} ${url.pathname}` },
        },
        404,
      )
    return handler(url, init)
  })
  vi.stubGlobal('fetch', fn)
  return { fn, calls }
}

export function renderApp(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

export const unauthenticated = () =>
  json({ error: { code: 'unauthorized', message: 'Authentication required' } }, 401)
