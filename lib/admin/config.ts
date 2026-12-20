export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? 'akash@glifz.com,jinan@glifz.com,hello@glifz.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const SESSION_HOURS = 12;
export const OTP_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;

export const COOKIE_NAME = process.env.NODE_ENV === 'production' ? '__Host-glifz_admin' : 'glifz_admin';

export function sessionSecret(): Uint8Array {
  const raw = process.env.ADMIN_SESSION_SECRET ?? '';
  if (raw.length < 32) throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters');
  return new TextEncoder().encode(raw);
}
