import type { Mailer, MailMessage } from '../src/mailer.js'
import type { GoogleClient, GoogleProfile } from '../src/google.js'

export const secret = 'j'.repeat(40)

export const config = {
  jwtSecret: secret,
  jwtTtlSeconds: 600,
  resetTtlSeconds: 900,
  publicUrl: 'http://localhost:8080',
  adminEmails: ['boss@example.com'],
  bcryptCost: 4,
  secureCookies: false,
}

export class FakeMailer implements Mailer {
  sent: MailMessage[] = []
  fail = false
  async send(message: MailMessage) {
    if (this.fail) throw new Error('smtp down')
    this.sent.push(message)
  }
  /** Reset token from the most recent email's link. */
  lastToken(): string {
    const html = this.sent.at(-1)?.html ?? ''
    const m = /reset-password\/([\w.-]+)/.exec(html)
    if (!m?.[1]) throw new Error('no reset link in last email')
    return m[1]
  }
}

export class FakeGoogle implements GoogleClient {
  profile: GoogleProfile = {
    id: 'g-1',
    email: 'new@example.com',
    emailVerified: true,
    name: 'New Person',
    givenName: 'New',
    familyName: 'Person',
  }
  authUrl(state: string) {
    return `https://accounts.example/auth?state=${state}`
  }
  async fetchProfile() {
    return this.profile
  }
}

export const newUser = (n = 'a') => ({
  username: `user_${n}_name`,
  email: `${n}@example.com`,
  password: 'correct horse battery',
  firstName: 'Test',
})
