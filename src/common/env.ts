export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`${name} environment variable is required`);
  }
  return value.trim();
}

export function requireJwtSecret(name: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET'): string {
  const value = requireEnv(name);
  const production = (process.env.NODE_ENV || 'development') === 'production';
  const insecure =
    value === 'super_secret_access_key' ||
    value === 'super_secret_refresh_key' ||
    value.startsWith('generate_a_long_random');

  if (production && insecure) {
    throw new Error(`${name} must be a unique secret in production`);
  }

  return value;
}
