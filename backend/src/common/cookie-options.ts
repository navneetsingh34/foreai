import { CookieOptions } from 'express';

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

function cookieSameSite(): 'lax' | 'none' | 'strict' {
  const configured = (process.env.COOKIE_SAMESITE || '').toLowerCase();
  if (configured === 'none' || configured === 'lax' || configured === 'strict') {
    return configured;
  }

  if (!isProduction()) {
    return 'lax';
  }

  try {
    const frontend = process.env.FRONTEND_URL;
    const api = process.env.API_BASE_URL;
    if (frontend && api) {
      const feHost = new URL(frontend).hostname;
      const apiHost = new URL(api).hostname;
      if (feHost !== apiHost) {
        return 'none';
      }
    }
  } catch {
    return 'lax';
  }

  return 'lax';
}

export function authCookieOptions(maxAge: number, httpOnly = true): CookieOptions {
  const sameSite = cookieSameSite();
  return {
    httpOnly,
    path: '/',
    sameSite,
    secure: isProduction() || sameSite === 'none',
    maxAge,
  };
}

export function clearAuthCookieOptions(httpOnly = true): CookieOptions {
  const sameSite = cookieSameSite();
  return {
    httpOnly,
    path: '/',
    sameSite,
    secure: isProduction() || sameSite === 'none',
  };
}
