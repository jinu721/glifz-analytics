import { createHmac } from 'node:crypto';
import { db, ready } from '@/lib/db';
import { clientIp, geo, sha256 } from '@/lib/admin/request';
import { siteForOrigin } from '@/lib/sites';
import { isBot, parseUa } from '@/lib/ua';

const VITALS = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']);
const RATINGS = new Set(['good', 'needs-improvement', 'poor']);

const str = (v: unknown, max: number) => (typeof v === 'string' && v.length ? v.slice(0, max) : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const id = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : null);

function cors(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function cleanPath(v: unknown) {
  const raw = str(v, 500);
  if (!raw || !raw.startsWith('/')) return null;
  return raw.split('#')[0].split('?')[0] || '/';
}

function refHost(ref: string | null, siteOrigins: string[]) {
  if (!ref) return null;
  try {
    const u = new URL(ref);
    if (siteOrigins.includes(u.origin)) return null;
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function visitorSalt() {
  const secret = process.env.VISITOR_SALT_SECRET ?? process.env.ADMIN_SESSION_SECRET ?? '';
  return createHmac('sha256', secret).update(new Date().toISOString().slice(0, 10)).digest('hex');
}

export function OPTIONS(req: Request) {
  const site = siteForOrigin(req.headers.get('origin'));
  if (!site) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: cors(req.headers.get('origin')!) });
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  const site = siteForOrigin(origin);
  if (!site || !origin) return new Response(null, { status: 403 });
  const headers = cors(origin);
  const ua = req.headers.get('user-agent') ?? '';
  if (isBot(ua)) return new Response(null, { status: 204, headers });

  const text = await req.text();
  if (text.length > 4096) return new Response(null, { status: 413, headers });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers });
  }

  await ready();
  const sql = db();

  if (body.t === 'pv') {
    const pid = id(body.pid);
    const sid = id(body.sid);
    const path = cleanPath(body.path);
    if (!pid || !sid || !path) return new Response(null, { status: 400, headers });
    const ref = str(body.ref, 500);
    const sw = num(body.sw);
    const { browser, os, device } = parseUa(ua, sw);
    const g = geo(req.headers);
    const visitor = sha256(`${visitorSalt()}:${site.id}:${clientIp(req.headers)}:${ua}`).slice(0, 32);
    const utm = (k: string) => str((body.utm as Record<string, unknown> | undefined)?.[k], 120)?.toLowerCase() ?? null;
    await sql`insert into pageviews ${sql({
      pid,
      site: site.id,
      path,
      title: str(body.title, 200),
      referrer: ref,
      referrer_host: refHost(ref, site.origins),
      utm_source: utm('source'),
      utm_medium: utm('medium'),
      utm_campaign: utm('campaign'),
      utm_term: utm('term'),
      utm_content: utm('content'),
      country: g.country,
      region: g.region,
      city: g.city,
      device,
      browser,
      os,
      lang: str(body.lang, 20),
      screen_w: sw === null ? null : Math.round(Math.min(Math.max(sw, 0), 10000)),
      visitor,
      session: sid,
      is_new: body.new === true,
    })} on conflict (pid) do nothing`;
  } else if (body.t === 'leave') {
    const pid = id(body.pid);
    const ms = num(body.ms);
    if (!pid || ms === null) return new Response(null, { status: 400, headers });
    const capped = Math.round(Math.min(Math.max(ms, 0), 30 * 60 * 1000));
    await sql`update pageviews set duration_ms = greatest(duration_ms, ${capped})
      where pid = ${pid} and site = ${site.id} and ts > now() - interval '2 hours'`;
  } else if (body.t === 'vital') {
    const name = str(body.name, 8);
    const value = num(body.value);
    const path = cleanPath(body.path);
    if (!name || !VITALS.has(name) || value === null || value < 0 || !path) {
      return new Response(null, { status: 400, headers });
    }
    const rating = str(body.rating, 20);
    await sql`insert into vitals ${sql({
      site: site.id,
      path,
      name,
      value: Math.min(value, 120000),
      rating: rating && RATINGS.has(rating) ? rating : null,
      device: parseUa(ua, num(body.sw)).device,
    })}`;
  } else {
    return new Response(null, { status: 400, headers });
  }

  return new Response(null, { status: 204, headers });
}
