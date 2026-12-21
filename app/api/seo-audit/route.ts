import { currentAdmin } from '@/lib/admin/auth';
import { runAudit } from '@/lib/seo';
import { siteById } from '@/lib/sites';

export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await currentAdmin())) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const site = siteById(new URL(req.url).searchParams.get('site'));
  return Response.json(await runAudit(site));
}
