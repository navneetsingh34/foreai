import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleProfile } from './account.service';

/**
 * Minimal Google OAuth 2.0 (authorization-code flow) without extra dependencies.
 * The redirect URI goes through the public site's /api/v1 proxy so the session cookies
 * end up first-party on the site's own domain.
 */
@Injectable()
export class GoogleService {
  constructor(private readonly config: ConfigService) {}

  get enabled() {
    return Boolean(this.clientId && this.clientSecret);
  }

  /** Public site origin, e.g. http://localhost:3000 */
  get siteUrl() {
    return (this.config.get<string>('FRONTEND_URL')?.trim() || 'http://localhost:3000').replace(/\/$/, '');
  }

  authUrl(state: string) {
    const params = new URLSearchParams({
      client_id: this.clientId!,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async profileFromCode(code: string): Promise<GoogleProfile> {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        redirect_uri: this.redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) throw new Error(`Google token exchange failed (${tokenRes.status})`);
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) throw new Error(`Google userinfo failed (${infoRes.status})`);
    const info = (await infoRes.json()) as Partial<GoogleProfile>;
    if (!info.sub || !info.email) throw new Error('Google profile missing id or email');
    return { sub: info.sub, email: info.email, email_verified: info.email_verified === true, name: info.name };
  }

  private get redirectUri() {
    return `${this.siteUrl}/api/v1/account/google/callback`;
  }

  private get clientId() {
    return this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
  }

  private get clientSecret() {
    return this.config.get<string>('GOOGLE_CLIENT_SECRET')?.trim();
  }
}
