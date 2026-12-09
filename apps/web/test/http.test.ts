import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, http } from '../src/api/http'
import { json, mockFetch } from './utils'

afterEach(() => vi.unstubAllGlobals())

describe('http()', () => {
  it('returns parsed JSON for 2xx and sends JSON bodies with same-origin credentials', async () => {
    const { fn } = mockFetch({ 'POST /api/v1/things': () => json({ ok: true }, 201) })
    await expect(http('/things', { method: 'POST', body: { a: 1 } })).resolves.toEqual({
      ok: true,
    })
    const init = fn.mock.calls[0]?.[1] as RequestInit
    expect(init.credentials).toBe('same-origin')
    expect(init.body).toBe('{"a":1}')
    expect((init.headers as Record<string, string>)['content-type']).toBe(
      'application/json',
    )
  })

  it('returns undefined for 204', async () => {
    mockFetch({ 'DELETE /api/v1/things/1': () => json(null, 204) })
    await expect(http('/things/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws ApiError with the server error envelope on non-2xx (the legacy helpers returned the error instead)', async () => {
    mockFetch({
      'GET /api/v1/x': () =>
        json({ error: { code: 'forbidden', message: 'Nope', details: [1] } }, 403),
    })
    const err = await http('/x').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 403,
      code: 'forbidden',
      message: 'Nope',
      details: [1],
    })
  })

  it('throws a generic ApiError for non-JSON error bodies and for network failures', async () => {
    mockFetch({
      'GET /api/v1/html': () => new Response('<h1>Bad gateway</h1>', { status: 502 }),
    })
    await expect(http('/html')).rejects.toMatchObject({ status: 502, code: 'http_error' })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed to fetch')))
    await expect(http('/x')).rejects.toMatchObject({ status: 0, code: 'network_error' })
  })
})
