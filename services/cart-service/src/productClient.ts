import { UpstreamError, fetchJson } from '@amour/common'
import type { ProductSummary } from './types.js'

export interface ProductClient {
  /** Returns the products that exist; unknown ids are simply absent from the result. */
  getMany(ids: string[], requestId?: string): Promise<ProductSummary[]>
}

export class HttpProductClient implements ProductClient {
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: string[], requestId?: string): Promise<ProductSummary[]> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return []
    const page = await fetchJson<{ items: ProductSummary[] }>(
      `${this.baseUrl}/api/v1/products?ids=${unique.join(',')}&limit=100`,
      { requestId, timeoutMs: 3000 },
    ).catch((e) => {
      throw e instanceof UpstreamError
        ? e
        : new UpstreamError('product-service unavailable')
    })
    return page.items
  }
}
