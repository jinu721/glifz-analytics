import 'server-only';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db, ready } from '@/lib/db';
import { ADMIN_EMAILS, COOKIE_NAME, OTP_MAX_ATTEMPTS, OTP_MINUTES, SESSION_HOURS, sessionSecret } from '@/lib/admin/config';
import { sendOtpEmail } from '@/lib/admin/mail';
import { clientIp, geo, sha256 } from '@/lib/admin/request';
import { readSession, signSession } from '@/lib/admin/token';

const WINDOW_MIN = 15;
const LIMITS = { otpEmail: 3, otpIp: 10, verifyIp: 20 };

const normalize = (email: string) => email.trim().toLowerCase();

function codeHash(email: string, code: string) {
  return createHmac('sha256', Buffer.from(sessionSecret())).update(`${email}:${code}`).digest('hex');
}

async function hit(kind: string, key: string, limit: number): Promise<boolean> {
  const sql = db();
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from admin_attempts
    where kind = ${kind} and key = ${key} and ts > now() - make_interval(mins => ${WINDOW_MIN})`;
  if (n >= limit) return false;
  await sql`insert into admin_attempts (kind, key) values (${kind}, ${key})`;
  return true;
}

async function audit(email: string, success: boolean, reason: string, h: Headers) {
  const g = geo(h);
  await db()`insert into admin_logins (email, ip, country, ua, success, reason)
    values (${email}, ${clientIp(h)}, ${g.country}, ${(h.get('user-agent') ?? '').slice(0, 300)}, ${success}, ${reason})`;
}

export async function requestCode(rawEmail: string, h: Headers): Promise<'sent' | 'limited'> {
  await ready();
  const email = normalize(rawEmail).slice(0, 200);
  const ip = clientIp(h);
  if (!(await hit('otp-ip', ip, LIMITS.otpIp))) return 'limited';
  if (!ADMIN_EMAILS.includes(email)) {
    await audit(email, false, 'email not allowed', h);
    return 'sent';
  }
  if (!(await hit('otp-email', email, LIMITS.otpEmail))) return 'limited';
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const sql = db();
  await sql`update admin_otps set used_at = now() where email = ${email} and used_at is null`;
  await sql`insert into admin_otps (email, code_hash, expires_at, ip)
    values (${email}, ${codeHash(email, code)}, now() + make_interval(mins => ${OTP_MINUTES}), ${ip})`;
  const g = geo(h);
  await sendOtpEmail(email, code, { ip, place: [g.city, g.country].filter(Boolean).join(', ') || 'an unknown location' });
  return 'sent';
}

export async function verifyCode(rawEmail: string, rawCode: string, h: Headers): Promise<'ok' | 'invalid' | 'limited'> {
  await ready();
  const email = normalize(rawEmail).slice(0, 200);
  const code = rawCode.replace(/\D/g, '').slice(0, 6);
  const ip = clientIp(h);
  if (!(await hit('verify-ip', ip, LIMITS.verifyIp))) return 'limited';
  const sql = db();
  const [row] = await sql<{ id: number; code_hash: string; attempts: number }[]>`
    select id, code_hash, attempts from admin_otps
    where email = ${email} and used_at is null and expires_at > now()
    order by created_at desc limit 1`;
  if (!row || code.length !== 6 || !ADMIN_EMAILS.includes(email)) {
    await audit(email, false, 'no active code', h);
    return 'invalid';
  }
  const attempts = row.attempts + 1;
  const expected = Buffer.from(row.code_hash, 'hex');
  const given = Buffer.from(codeHash(email, code), 'hex');
  const match = expected.length === given.length && timingSafeEqual(expected, given);
  if (!match) {
    await sql`update admin_otps set attempts = ${attempts}, used_at = case when ${attempts} >= ${OTP_MAX_ATTEMPTS} then now() else null end where id = ${row.id}`;
    await audit(email, false, attempts >= OTP_MAX_ATTEMPTS ? 'too many wrong codes' : 'wrong code', h);
    return 'invalid';
  }
  await sql`update admin_otps set used_at = now(), attempts = ${attempts} where id = ${row.id}`;
  const sid = randomBytes(32).toString('base64url');
  await sql`insert into admin_sessions (id, email, ua_hash, ip, expires_at)
    values (${sid}, ${email}, ${sha256(h.get('user-agent') ?? '')}, ${ip}, now() + make_interval(hours => ${SESSION_HOURS}))`;
  await audit(email, true, 'signed in', h);
  const token = await signSession({ sid, email });
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_HOURS * 3600,
    priority: 'high',
  });
  return 'ok';
}

export type AdminUser = { email: string; sid: string };

export async function currentAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const claims = await readSession(token);
  if (!claims) return null;
  await ready();
  const h = await headers();
  const sql = db();
  const [row] = await sql<{ email: string; ua_hash: string }[]>`
    select email, ua_hash from admin_sessions
    where id = ${claims.sid} and revoked_at is null and expires_at > now()`;
  if (!row || row.email !== claims.email || !ADMIN_EMAILS.includes(row.email)) return null;
  if (row.ua_hash !== sha256(h.get('user-agent') ?? '')) return null;
  await sql`update admin_sessions set last_seen_at = now() where id = ${claims.sid}`;
  return { email: row.email, sid: claims.sid };
}

export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) redirect('/admin/login');
  return user;
}

export async function signOut() {
  const jar = await cookies();
  const claims = await readSession(jar.get(COOKIE_NAME)?.value);
  if (claims) {
    await ready();
    await db()`update admin_sessions set revoked_at = now() where id = ${claims.sid}`;
  }
  jar.delete(COOKIE_NAME);
}
