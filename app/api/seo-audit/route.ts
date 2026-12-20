import { currentAdmin } from '@/lib/admin/auth';
import { siteById } from '@/lib/sites';

export const maxDuration = 60;

export type AuditPage = {
  url: string;
  status: number;
  ms: number;
  title: string | null;
  description: string | null;
  canonical: string | null;
  ogImage: boolean;
  h1: number;
  noindex: boolean;
  imgNoAlt: number;
  issues: string[];
};

const meta = (html: string, attr: string, key: string) => {
  const re = new RegExp(`<meta[^>]+${attr}=["']${key}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag?.match(/content=["']([^"']*)["']/i)?.[1] ?? null;
};

async function fetchText(url: string) {
  const started = Date.now();
  const res = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'GlifzAnalytics-SEOAudit/1.0' },
    cache: 'no-store',
  });
  return { res, text: await res.text(), ms: Date.now() - started };
}

async function audit(url: string): Promise<AuditPage> {
  try {
    const { res, text, ms } = await fetchText(url);
    const title = text.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? null;
    const description = meta(text, 'name', 'description');
    const canonical = text.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0].match(/href=["']([^"']*)["']/i)?.[1] ?? null;
    const ogImage = !!meta(text, 'property', 'og:image');
    const h1 = (text.match(/<h1[\s>]/gi) ?? []).length;
    const robots = meta(text, 'name', 'robots') ?? '';
    const noindex = /noindex/i.test(robots) || /noindex/i.test(res.headers.get('x-robots-tag') ?? '');
    const imgNoAlt = (text.match(/<img\b(?![^>]*\balt=)[^>]*>/gi) ?? []).length;
    const issues: string[] = [];
    if (res.status !== 200) issues.push(`HTTP ${res.status}`);
    if (!title) issues.push('Missing title');
    else if (title.length < 30 || title.length > 65) issues.push(`Title is ${title.length} chars (aim 30–65)`);
    if (!description) issues.push('Missing meta description');
    else if (description.length < 70 || description.length > 160)
      issues.push(`Description is ${description.length} chars (aim 70–160)`);
    if (!canonical) issues.push('No canonical');
    if (!ogImage) issues.push('No og:image');
    if (h1 !== 1) issues.push(h1 === 0 ? 'No h1' : `${h1} h1 tags`);
    if (noindex) issues.push('Marked noindex');
    if (imgNoAlt) issues.push(`${imgNoAlt} image${imgNoAlt > 1 ? 's' : ''} without alt`);
    if (ms > 1800) issues.push(`Slow response (${ms} ms)`);
    return { url, status: res.status, ms, title, description, canonical, ogImage, h1, noindex, imgNoAlt, issues };
  } catch {
    return {
      url,
      status: 0,
      ms: 0,
      title: null,
      description: null,
      canonical: null,
      ogImage: false,
      h1: 0,
      noindex: false,
      imgNoAlt: 0,
      issues: ['Could not fetch'],
    };
  }
}

export async function GET(req: Request) {
  if (!(await currentAdmin())) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const site = siteById(new URL(req.url).searchParams.get('site'));
  const base = new URL(process.env.SEO_AUDIT_BASE ?? site.url);
  const bare = (h: string) => h.replace(/^www\./, '');
  let origin = base.origin;
  try {
    const res = await fetch(base, { redirect: 'follow', signal: AbortSignal.timeout(10000), cache: 'no-store' });
    const final = new URL(res.url);
    if (bare(final.hostname) === bare(base.hostname)) origin = final.origin;
  } catch {}
  let urls: string[] = [];
  let robotsOk = false;
  let sitemapOk = false;
  try {
    const robots = await fetchText(`${origin}/robots.txt`);
    robotsOk = robots.res.status === 200;
  } catch {}
  try {
    const sm = await fetchText(`${origin}/sitemap.xml`);
    sitemapOk = sm.res.status === 200;
    urls = [...sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]);
  } catch {}
  const pages = [
    ...new Set(
      urls
        .map((u) => {
          try {
            const p = new URL(u);
            return `${origin}${p.pathname}`;
          } catch {
            return null;
          }
        })
        .filter((u): u is string => !!u),
    ),
  ].slice(0, 30);
  if (!pages.length) pages.push(`${origin}/`);
  const results: AuditPage[] = [];
  for (let i = 0; i < pages.length; i += 6) {
    results.push(...(await Promise.all(pages.slice(i, i + 6).map(audit))));
  }
  return Response.json({ origin, robotsOk, sitemapOk, pages: results, checkedAt: new Date().toISOString() });
}
