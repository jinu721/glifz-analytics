import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_NAME } from '@/lib/admin/config';
import { readSession } from '@/lib/admin/token';

const PUBLIC = ['/login', '/api/auth/otp', '/api/auth/verify', '/api/collect', '/api/health', '/robots.txt'];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const res = PUBLIC.some((p) => pathname === p)
    ? NextResponse.next()
    : (await readSession(req.cookies.get(COOKIE_NAME)?.value))
      ? NextResponse.next()
      : pathname.startsWith('/api/')
        ? NextResponse.json({ error: 'unauthorized' }, { status: 401 })
        : NextResponse.redirect(new URL('/login', req.url));
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (pathname !== '/api/collect') {
    res.headers.set('X-Frame-Options', 'DENY');
    res.headers.set('Referrer-Policy', 'same-origin');
    res.headers.set('X-Content-Type-Options', 'nosniff');
    res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.headers.set('Cache-Control', 'no-store');
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|jpg|jpeg|webp|txt)$).*)'],
};
