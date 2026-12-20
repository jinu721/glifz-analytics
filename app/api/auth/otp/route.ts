import { requestCode } from '@/lib/admin/auth';
import { sameOrigin } from '@/lib/admin/request';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  if (!sameOrigin(req.headers, req.url)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!EMAIL.test(email)) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 });
  try {
    const result = await requestCode(email, req.headers);
    if (result === 'limited') {
      return Response.json({ error: 'Too many requests. Try again in 15 minutes.' }, { status: 429 });
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error('[auth] otp failed', err);
    return Response.json({ error: 'Could not send the code. Try again shortly.' }, { status: 500 });
  }
}
