import { verifyCode } from '@/lib/admin/auth';
import { sameOrigin } from '@/lib/admin/request';

export async function POST(req: Request) {
  if (!sameOrigin(req.headers, req.url)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email : '';
  const code = typeof body?.code === 'string' ? body.code : '';
  try {
    const result = await verifyCode(email, code, req.headers);
    if (result === 'limited') {
      return Response.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 });
    }
    if (result === 'invalid') {
      return Response.json({ error: 'That code is wrong or expired.' }, { status: 401 });
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error('[auth] verify failed', err);
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
  }
}
