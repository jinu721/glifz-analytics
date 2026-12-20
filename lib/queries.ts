import 'server-only';
import { db, ready } from '@/lib/db';

export const RANGES = {
  '24h': { label: 'Last 24 hours', hours: 24, bucket: 'hour' },
  '7d': { label: 'Last 7 days', hours: 24 * 7, bucket: 'day' },
  '30d': { label: 'Last 30 days', hours: 24 * 30, bucket: 'day' },
  '90d': { label: 'Last 90 days', hours: 24 * 90, bucket: 'day' },
} as const;

export type RangeKey = keyof typeof RANGES;

export const TZ = process.env.ANALYTICS_TZ ?? 'Asia/Kolkata';

const SEARCH = `'google|bing|duckduckgo|yahoo|yandex|baidu|ecosia|brave|search\\.|startpage|naver|seznam|qwant'`;
const SOCIAL = `'facebook|instagram|linkedin|lnkd|twitter|t\\.co$|x\\.com|reddit|youtube|pinterest|tiktok|threads|whatsapp|telegram|quora|medium'`;
const AI = `'chatgpt|openai|perplexity|claude|gemini|copilot|you\\.com|phind'`;

const CHANNEL = `
  case
    when utm_medium ~* '^(cpc|ppc|paid|paidsearch|paid_search|display|banner|cpm)' then 'Paid'
    when utm_medium ~* 'email|newsletter' or utm_source ~* 'newsletter|mailchimp|email' then 'Email'
    when referrer_host ~* ${AI} or utm_source ~* ${AI} then 'AI assistants'
    when referrer_host ~* ${SEARCH} or utm_medium ~* 'organic' then 'Organic search'
    when referrer_host ~* ${SOCIAL} or utm_medium ~* 'social' or utm_source ~* ${SOCIAL} then 'Social'
    when referrer_host is not null or utm_source is not null then 'Referral'
    else 'Direct'
  end`;

export type Kpis = {
  visitors: number;
  pageviews: number;
  sessions: number;
  bounce: number;
  engaged: number;
  perSession: number;
  newShare: number;
};

export type Row = { label: string; value: number; extra?: number };

async function kpis(site: string, from: Date, to: Date): Promise<Kpis> {
  const sql = db();
  const [k] = await sql<
    { visitors: number; pageviews: number; sessions: number; bounced: number; engaged: number; new_visitors: number }[]
  >`
    with s as (
      select session, count(*) as views, sum(duration_ms) as dur
      from pageviews where site = ${site} and ts >= ${from} and ts < ${to}
      group by session
    )
    select
      (select count(distinct visitor) from pageviews where site = ${site} and ts >= ${from} and ts < ${to})::int as visitors,
      coalesce((select sum(views) from s), 0)::int as pageviews,
      (select count(*) from s)::int as sessions,
      (select count(*) from s where views = 1 and dur < 10000)::int as bounced,
      coalesce((select avg(dur) from s), 0)::float as engaged,
      (select count(distinct visitor) from pageviews where site = ${site} and ts >= ${from} and ts < ${to} and is_new)::int as new_visitors`;
  return {
    visitors: k.visitors,
    pageviews: k.pageviews,
    sessions: k.sessions,
    bounce: k.sessions ? k.bounced / k.sessions : 0,
    engaged: k.engaged / 1000,
    perSession: k.sessions ? k.pageviews / k.sessions : 0,
    newShare: k.visitors ? Math.min(k.new_visitors / k.visitors, 1) : 0,
  };
}

async function trend(site: string, from: Date, to: Date, bucket: 'hour' | 'day') {
  const sql = db();
  const step = bucket === 'hour' ? '1 hour' : '1 day';
  return sql<{ t: string; visitors: number; pageviews: number }[]>`
    with b as (
      select generate_series(
        date_trunc(${bucket}, ${from}::timestamptz at time zone ${TZ}),
        date_trunc(${bucket}, ${to}::timestamptz at time zone ${TZ}),
        ${step}::interval
      ) as t
    ), p as (
      select date_trunc(${bucket}, ts at time zone ${TZ}) as t, count(distinct visitor) as visitors, count(*) as pageviews
      from pageviews where site = ${site} and ts >= ${from} and ts < ${to}
      group by 1
    )
    select to_char(b.t, 'YYYY-MM-DD"T"HH24:MI') as t, coalesce(p.visitors, 0)::int as visitors, coalesce(p.pageviews, 0)::int as pageviews
    from b left join p on p.t = b.t order by b.t`;
}

function group(site: string, from: Date, to: Date, expr: string, limit = 8, where = 'true') {
  return db().unsafe<Row[]>(
    `select ${expr} as label, count(distinct visitor)::int as value, count(*)::int as extra
     from pageviews where site = $1 and ts >= $2 and ts < $3 and (${where})
     group by 1 having ${expr} is not null order by 2 desc, 3 desc limit ${limit}`,
    [site, from, to],
  );
}

async function pages(site: string, from: Date, to: Date) {
  return db()<{ path: string; views: number; visitors: number; dur: number }[]>`
    select path, count(*)::int as views, count(distinct visitor)::int as visitors, coalesce(avg(nullif(duration_ms, 0)), 0)::float / 1000 as dur
    from pageviews where site = ${site} and ts >= ${from} and ts < ${to}
    group by path order by views desc limit 10`;
}

async function entries(site: string, from: Date, to: Date) {
  return db()<Row[]>`
    select path as label, count(*)::int as value from (
      select distinct on (session) session, path from pageviews
      where site = ${site} and ts >= ${from} and ts < ${to} order by session, ts
    ) f group by path order by 2 desc limit 8`;
}

async function utm(site: string, from: Date, to: Date) {
  return db()<{ source: string; medium: string | null; campaign: string | null; visitors: number; views: number }[]>`
    select utm_source as source, utm_medium as medium, utm_campaign as campaign,
      count(distinct visitor)::int as visitors, count(*)::int as views
    from pageviews where site = ${site} and ts >= ${from} and ts < ${to} and utm_source is not null
    group by 1, 2, 3 order by visitors desc, views desc limit 12`;
}

async function heat(site: string, from: Date, to: Date) {
  return db()<{ dow: number; hour: number; n: number }[]>`
    select extract(isodow from ts at time zone ${TZ})::int as dow, extract(hour from ts at time zone ${TZ})::int as hour, count(*)::int as n
    from pageviews where site = ${site} and ts >= ${from} and ts < ${to} group by 1, 2`;
}

async function vitals(site: string, from: Date, to: Date) {
  return db()<{ name: string; p75: number; n: number; good: number }[]>`
    select name, percentile_cont(0.75) within group (order by value)::float as p75, count(*)::int as n,
      (count(*) filter (where rating = 'good'))::float / greatest(count(*), 1) as good
    from vitals where site = ${site} and ts >= ${from} and ts < ${to} group by name`;
}

async function slowPages(site: string, from: Date, to: Date) {
  return db()<{ path: string; p75: number; n: number }[]>`
    select path, percentile_cont(0.75) within group (order by value)::float as p75, count(*)::int as n
    from vitals where site = ${site} and name = 'LCP' and ts >= ${from} and ts < ${to}
    group by path having count(*) >= 1 order by p75 desc limit 6`;
}

async function realtime(site: string) {
  const sql = db();
  const [r] = await sql<{ n: number }[]>`
    select count(distinct visitor)::int as n from pageviews where site = ${site} and ts > now() - interval '5 minutes'`;
  const top = await sql<Row[]>`
    select path as label, count(distinct visitor)::int as value from pageviews
    where site = ${site} and ts > now() - interval '5 minutes' group by path order by 2 desc limit 4`;
  return { now: r.n, pages: top };
}

async function logins() {
  return db()<{ email: string; ip: string | null; country: string | null; success: boolean; reason: string | null; ts: Date }[]>`
    select email, ip, country, success, reason, ts from admin_logins order by ts desc limit 8`;
}

export async function dashboard(site: string, range: RangeKey) {
  await ready();
  const r = RANGES[range];
  const to = new Date();
  const from = new Date(to.getTime() - r.hours * 3600_000);
  const prevFrom = new Date(from.getTime() - r.hours * 3600_000);
  const [
    now,
    prev,
    series,
    topPages,
    entryPages,
    channels,
    sources,
    campaigns,
    countries,
    cities,
    devices,
    browsers,
    systems,
    languages,
    heatmap,
    webVitals,
    slow,
    live,
    signins,
    searchEngines,
  ] = await Promise.all([
    kpis(site, from, to),
    kpis(site, prevFrom, from),
    trend(site, from, to, r.bucket),
    pages(site, from, to),
    entries(site, from, to),
    group(site, from, to, CHANNEL, 7),
    group(site, from, to, `coalesce(referrer_host, '(direct)')`, 8),
    utm(site, from, to),
    group(site, from, to, 'country', 10),
    group(site, from, to, `nullif(concat_ws(', ', city, country), '')`, 6, 'city is not null'),
    group(site, from, to, 'device', 4),
    group(site, from, to, 'browser', 6),
    group(site, from, to, 'os', 6),
    group(site, from, to, `split_part(lang, '-', 1)`, 6),
    heat(site, from, to),
    vitals(site, from, to),
    slowPages(site, from, to),
    realtime(site),
    logins(),
    group(site, from, to, 'referrer_host', 6, `referrer_host ~* ${SEARCH}`),
  ]);
  return {
    range: r,
    now,
    prev,
    series: [...series],
    topPages: [...topPages],
    entryPages: [...entryPages],
    channels: [...channels],
    sources: [...sources],
    campaigns: [...campaigns],
    countries: [...countries],
    cities: [...cities],
    devices: [...devices],
    browsers: [...browsers],
    systems: [...systems],
    languages: [...languages],
    heatmap: [...heatmap],
    webVitals: [...webVitals],
    slow: [...slow],
    live,
    signins: [...signins],
    searchEngines: [...searchEngines],
  };
}

export type Dashboard = Awaited<ReturnType<typeof dashboard>>;
