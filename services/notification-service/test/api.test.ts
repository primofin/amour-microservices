import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createLogger } from '@amour/common'
import { createApp } from '../src/app.js'
import type { EmailChannel } from '../src/channels.js'

const key = 'internal-key-1234567'
const setup = (ready = true) => {
  const send = vi.fn().mockResolvedValue(undefined)
  const email: EmailChannel = { send, isReady: async () => ready }
  const app = createApp({
    email,
    internalApiKey: key,
    logger: createLogger({ service: 't', level: 'silent' }),
  })
  return { app, send }
}
const body = { to: 'Someone@Example.com', subject: 'Hi', html: '<p>hello</p>' }

describe('POST /internal/email', () => {
  it('requires the internal API key', async () => {
    const { app, send } = setup()
    await request(app).post('/internal/email').send(body).expect(401)
    await request(app)
      .post('/internal/email')
      .set('x-internal-api-key', 'wrong')
      .send(body)
      .expect(401)
    expect(send).not.toHaveBeenCalled()
  })
  it('sends a valid message', async () => {
    const { app, send } = setup()
    await request(app)
      .post('/internal/email')
      .set('x-internal-api-key', key)
      .send(body)
      .expect(202)
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'someone@example.com', subject: 'Hi' }),
    )
  })
  it('validates the payload', async () => {
    const { app } = setup()
    await request(app)
      .post('/internal/email')
      .set('x-internal-api-key', key)
      .send({ to: 'nope' })
      .expect(400)
  })
  it('does not leak SMTP errors', async () => {
    const { app, send } = setup()
    send.mockRejectedValue(new Error('smtp password is hunter2'))
    const res = await request(app)
      .post('/internal/email')
      .set('x-internal-api-key', key)
      .send(body)
      .expect(500)
    expect(JSON.stringify(res.body)).not.toContain('hunter2')
  })
})

describe('health', () => {
  it('reports readiness from the channel', async () => {
    await request(setup(true).app).get('/readyz').expect(200)
    await request(setup(false).app).get('/readyz').expect(503)
  })
})
