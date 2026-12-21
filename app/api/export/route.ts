import { currentAdmin } from '@/lib/admin/auth';
import { dashboard, RANGES, TZ, type RangeKey } from '@/lib/queries';
import { exportJson, exportMarkdown } from '@/lib/report';
import { runAudit } from '@/lib/seo';
import { siteById } from '@/lib/sites';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await currentAdmin())) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const site = siteById(q.get('site'));
  const range = (q.get('range') ?? '7d') as RangeKey;
  if (!(range in RANGES)) return Response.json({ error: 'bad range' }, { status: 400 });
  const format = q.get('format') === 'json' ? 'json' : 'md';
  const [d, audit] = await Promise.all([dashboard(site.id, range), q.get('seo') === '0' ? null : runAudit(site)]);
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${site.id.replace(/[^a-z0-9.-]/gi, '')}-analytics-${range}-${stamp}.${format}`;
  const body = format === 'json' ? JSON.stringify(exportJson(site, d, audit), null, 2) : exportMarkdown(site, d, audit, TZ);
  return new Response(body, {
    headers: {
      'Content-Type': format === 'json' ? 'application/json; charset=utf-8' : 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
