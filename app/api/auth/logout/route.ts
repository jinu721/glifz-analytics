import { signOut } from '@/lib/admin/auth';
import { sameOrigin } from '@/lib/admin/request';

export async function POST(req: Request) {
  if (!sameOrigin(req.headers, req.url)) return Response.json({ error: 'forbidden' }, { status: 403 });
  await signOut();
  return Response.json({ ok: true });
}
