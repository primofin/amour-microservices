import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { HttpProductClient } from '../src/productClient.js'
import { id, product } from './helpers.js'

let server: http.Server
let base: string
let hits = 0
let lastUrl = ''
let lastRequestId: string | undefined
let mode: 'ok' | 'flaky' | 'down' = 'ok'

beforeAll(async () => {
  server = http.createServer((req, res) => {
    hits++
    lastUrl = req.url ?? ''
    lastRequestId = req.headers['x-request-id'] as string | undefined
    if (mode === 'down' || (mode === 'flaky' && hits === 1)) {
      res.statusCode = 503
      res.end('{}')
      return
    }
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ items: [product(1)], total: 1, page: 1, limit: 100 }))
  })
  await new Promise<void>((r) => server.listen(0, r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server.close())

describe('HttpProductClient', () => {
  it('asks product-service for the ids, de-duplicated, and forwards the request id', async () => {
    mode = 'ok'
    const items = await new HttpProductClient(base).getMany(
      [id(1), id(1), id(2)],
      'req-123',
    )
    expect(items).toHaveLength(1)
    expect(lastUrl).toBe(`/api/v1/products?ids=${id(1)},${id(2)}&limit=100`)
    expect(lastRequestId).toBe('req-123')
  })
  it('retries once after a 5xx', async () => {
    mode = 'flaky'
    hits = 0
    await expect(new HttpProductClient(base).getMany([id(1)])).resolves.toHaveLength(1)
    expect(hits).toBe(2)
  })
  it('fails after the single retry', async () => {
    mode = 'down'
    hits = 0
    await expect(new HttpProductClient(base).getMany([id(1)])).rejects.toThrow()
    expect(hits).toBe(2)
  })
  it('makes no call for an empty list', async () => {
    hits = 0
    await new HttpProductClient(base).getMany([])
    expect(hits).toBe(0)
  })
})
