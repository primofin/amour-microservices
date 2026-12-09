import { INTERNAL_KEY_HEADER, fetchJson } from '@amour/common'

export interface MailMessage {
  to: string
  subject: string
  html: string
  text?: string
}

export interface Mailer {
  send(message: MailMessage, requestId?: string): Promise<void>
}

/** Calls notification-service (timeout + one retry). A message broker is the planned next step. */
export class HttpMailer implements Mailer {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  async send(message: MailMessage, requestId?: string): Promise<void> {
    await fetchJson(`${this.baseUrl}/internal/email`, {
      method: 'POST',
      headers: { [INTERNAL_KEY_HEADER]: this.apiKey },
      body: message,
      requestId,
      timeoutMs: 5000,
    })
  }
}
