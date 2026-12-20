import { jwtVerify, SignJWT } from 'jose';
import { SESSION_HOURS, sessionSecret } from '@/lib/admin/config';

const ISSUER = 'glifz-admin';
const AUDIENCE = 'glifz-admin-panel';

export type AdminClaims = { sid: string; email: string };

export async function signSession(claims: AdminClaims): Promise<string> {
  return new SignJWT({ email: claims.email })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sid)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(sessionSecret());
}

export async function readSession(token: string | undefined): Promise<AdminClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
    return { sid: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
