import { REQUEST_ID_HEADER } from './logger.js'

export class UpstreamError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly body?: unknown,
  ) {
    super(message)
    this.name = 'UpstreamError'
  }
}

export interface FetchJsonOptions {
  method?: string
  headers?: Record<string, string>
  body?: unknown
  timeoutMs?: number
  /** Retries after the first attempt, on network errors and 5xx only. Default 1. */
  retries?: number
  requestId?: string
  fetchImpl?: typeof fetch
}

/** Service-to-service JSON call with a timeout and a single retry. */
export async function fetchJson<T>(url: string, opts: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 3000, retries = 1, fetchImpl = fetch } = opts
  const headers: Record<string, string> = { accept: 'application/json', ...opts.headers }
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  if (opts.requestId) headers[REQUEST_ID_HEADER] = opts.requestId

  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchImpl(url, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(timeoutMs),
      })
      const text = await res.text()
      const data = text ? safeJson(text) : undefined
      if (res.ok) return data as T
      const err = new UpstreamError(`Upstream responded ${res.status}`, res.status, data)
      if (res.status < 500) throw err // client errors are not retried
      lastError = err
    } catch (e) {
      if (e instanceof UpstreamError && (e.status ?? 0) < 500) throw e
      lastError = e
    }
  }
  throw lastError instanceof UpstreamError
    ? lastError
    : new UpstreamError(
        `Upstream request failed: ${(lastError as Error)?.message ?? 'unknown'}`,
      )
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
