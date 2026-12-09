import nodemailer, { type Transporter } from 'nodemailer'
import type { Logger } from 'pino'

export interface EmailMessage {
  to: string
  subject: string
  html: string
  text?: string
}

export interface EmailChannel {
  send(message: EmailMessage): Promise<void>
  isReady(): Promise<boolean>
}

/** SMS sits behind an interface; only a stub exists until a provider is chosen. */
export interface SmsChannel {
  send(to: string, body: string): Promise<void>
}

export class StubSmsChannel implements SmsChannel {
  constructor(private readonly logger: Logger) {}
  async send(to: string): Promise<void> {
    this.logger.warn({ to: to.slice(-4) }, 'SMS not implemented; message dropped')
  }
}

export interface SmtpOptions {
  host: string
  port: number
  secure: boolean
  user?: string
  pass?: string
  from: string
}

export class SmtpEmailChannel implements EmailChannel {
  private readonly transport: Transporter

  constructor(private readonly opts: SmtpOptions) {
    this.transport = nodemailer.createTransport({
      host: opts.host,
      port: opts.port,
      secure: opts.secure,
      auth: opts.user ? { user: opts.user, pass: opts.pass ?? '' } : undefined,
      connectionTimeout: 5000,
      socketTimeout: 10000,
    })
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.opts.from, ...message })
  }

  async isReady(): Promise<boolean> {
    try {
      return await this.transport.verify()
    } catch {
      return false
    }
  }
}
