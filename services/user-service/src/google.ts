import { fetchJson } from '@amour/common'

export interface GoogleProfile {
  id: string
  email: string
  emailVerified: boolean
  name?: string
  givenName?: string
  familyName?: string
  picture?: string
}

export interface GoogleClient {
  authUrl(state: string): string
  fetchProfile(code: string): Promise<GoogleProfile>
}

/** Plain OAuth2 authorization-code flow; no passport, no server sessions (CSRF `state` lives in a cookie). */
export class HttpGoogleClient implements GoogleClient {
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly redirectUri: string,
  ) {}

  authUrl(state: string): string {
    const q = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
      state,
      prompt: 'select_account',
    })
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
  }

  async fetchProfile(code: string): Promise<GoogleProfile> {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(5000),
    })
    if (!tokenRes.ok) throw new Error(`Google token exchange failed (${tokenRes.status})`)
    const { access_token } = (await tokenRes.json()) as { access_token: string }
    const info = await fetchJson<{
      sub: string
      email: string
      email_verified?: boolean
      name?: string
      given_name?: string
      family_name?: string
      picture?: string
    }>('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${access_token}` },
    })
    return {
      id: info.sub,
      email: info.email.toLowerCase(),
      emailVerified: info.email_verified === true,
      name: info.name,
      givenName: info.given_name,
      familyName: info.family_name,
      picture: info.picture,
    }
  }
}
