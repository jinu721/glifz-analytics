import type { Dashboard } from '@/lib/queries';
import type { AuditResult } from '@/lib/seo';
import type { Site } from '@/lib/sites';
import { change, countryName, fmtDur, fmtPct, fmtVital, languageName, VITAL_SPEC, vitalStatus, type VitalName } from '@/lib/format';

const cell = (v: unknown) => String(v ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function table(head: string[], rows: unknown[][]) {
  if (!rows.length) return '_No data in this range._\n';
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n') + '\n';
}

const delta = (now: number, prev: number) => {
  const c = change(now, prev);
  return c == null ? 'new' : `${c >= 0 ? '+' : ''}${(c * 100).toFixed(0)}%`;
};

const dow = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function exportJson(site: Site, d: Dashboard, audit: AuditResult | null) {
  const data: Partial<Dashboard> = { ...d };
  delete data.signins;
  return { site: { id: site.id, name: site.name, url: site.url }, generatedAt: new Date().toISOString(), ...data, seo: audit };
}

export function exportMarkdown(site: Site, d: Dashboard, audit: AuditResult | null, tz: string) {
  const n = d.now;
  const p = d.prev;
  const out: string[] = [];
  out.push(`# ${site.name} analytics report`);
  out.push(`Site: ${site.url} · Range: ${d.range.label} · Generated: ${new Date().toISOString()} · Times in ${tz}`);
  out.push(
    'Cookieless analytics: visitors are counted by a daily-rotating hash, so the same person on two days counts twice. A visit ends after 30 minutes idle. Bounce = single-page visit under 10 seconds.\n',
  );

  out.push('## Headline numbers (vs previous period)');
  out.push(
    table(
      ['Metric', 'This period', 'Previous', 'Change'],
      [
        ['Visitors', n.visitors, p.visitors, delta(n.visitors, p.visitors)],
        ['Pageviews', n.pageviews, p.pageviews, delta(n.pageviews, p.pageviews)],
        ['Visits', n.sessions, p.sessions, delta(n.sessions, p.sessions)],
        ['Bounce rate', fmtPct(n.bounce), fmtPct(p.bounce), delta(n.bounce, p.bounce)],
        ['Avg. engaged time', fmtDur(n.engaged), fmtDur(p.engaged), delta(n.engaged, p.engaged)],
        ['Views per visit', n.perSession.toFixed(2), p.perSession.toFixed(2), delta(n.perSession, p.perSession)],
        ['New visitor share', fmtPct(n.newShare), fmtPct(p.newShare), delta(n.newShare, p.newShare)],
      ],
    ),
  );

  out.push(`## Traffic by ${d.range.bucket}`);
  out.push(table(['Time', 'Visitors', 'Pageviews'], d.series.filter((s) => s.visitors || s.pageviews).map((s) => [s.t.replace('T', ' '), s.visitors, s.pageviews])));

  out.push('## Top pages');
  out.push(table(['Path', 'Views', 'Visitors', 'Avg. time on page'], d.topPages.map((r) => [r.path, r.views, r.visitors, fmtDur(r.dur)])));
  out.push('## Entry pages');
  out.push(table(['Path', 'Visits started'], d.entryPages.map((r) => [r.label, r.value])));

  out.push('## Acquisition');
  out.push('### Channels');
  out.push(table(['Channel', 'Visitors', 'Pageviews'], d.channels.map((r) => [r.label, r.value, r.extra])));
  out.push('### Referrers');
  out.push(table(['Source', 'Visitors', 'Pageviews'], d.sources.map((r) => [r.label, r.value, r.extra])));
  out.push('### Search engines');
  out.push(table(['Engine', 'Visitors', 'Pageviews'], d.searchEngines.map((r) => [r.label, r.value, r.extra])));
  out.push('### UTM campaigns');
  out.push(table(['Source', 'Medium', 'Campaign', 'Visitors', 'Pageviews'], d.campaigns.map((r) => [r.source, r.medium, r.campaign, r.visitors, r.views])));

  out.push('## Audience');
  out.push('### Countries');
  out.push(table(['Country', 'Visitors', 'Pageviews'], d.countries.map((r) => [`${countryName(r.label)} (${r.label})`, r.value, r.extra])));
  out.push('### Cities');
  out.push(table(['City', 'Visitors', 'Pageviews'], d.cities.map((r) => [r.label, r.value, r.extra])));
  out.push('### Languages');
  out.push(table(['Language', 'Visitors', 'Pageviews'], d.languages.map((r) => [languageName(r.label), r.value, r.extra])));

  out.push('## Technology');
  out.push('### Devices');
  out.push(table(['Device', 'Visitors', 'Pageviews'], d.devices.map((r) => [r.label, r.value, r.extra])));
  out.push('### Browsers');
  out.push(table(['Browser', 'Visitors', 'Pageviews'], d.browsers.map((r) => [r.label, r.value, r.extra])));
  out.push('### Operating systems');
  out.push(table(['OS', 'Visitors', 'Pageviews'], d.systems.map((r) => [r.label, r.value, r.extra])));

  const busiest = [...d.heatmap].sort((a, b) => b.n - a.n).slice(0, 5);
  out.push('## Busiest hours');
  out.push(table(['Day', 'Hour', 'Pageviews'], busiest.map((h) => [dow[h.dow], `${String(h.hour).padStart(2, '0')}:00`, h.n])));

  out.push('## Core Web Vitals (real users, p75)');
  out.push(
    table(
      ['Metric', 'p75', 'Rating', 'Good share', 'Samples', 'Good ≤', 'Poor >'],
      d.webVitals
        .filter((v) => v.name in VITAL_SPEC)
        .map((v) => {
          const k = v.name as VitalName;
          const s = VITAL_SPEC[k];
          return [`${k} (${s.label})`, fmtVital(k, v.p75), vitalStatus(k, v.p75), fmtPct(v.good), v.n, fmtVital(k, s.good), fmtVital(k, s.poor)];
        }),
    ),
  );
  out.push('### Slowest pages by LCP');
  out.push(table(['Path', 'LCP p75', 'Samples'], d.slow.map((r) => [r.path, fmtVital('LCP', r.p75), r.n])));

  if (audit) {
    const issues = new Map<string, number>();
    for (const pg of audit.pages) for (const i of pg.issues) {
      const key = i
        .replace(/^(Title|Description) is \d+/, '$1 is N')
        .replace(/\(\d+ ms\)/, '(N ms)')
        .replace(/^\d+ (image|h1)/, 'N $1');
      issues.set(key, (issues.get(key) ?? 0) + 1);
    }
    out.push('## SEO audit');
    out.push(
      `Origin: ${audit.origin} · Health score: ${audit.score}/100 (share of pages with zero issues) · robots.txt: ${audit.robotsOk ? 'found' : 'missing'} · sitemap.xml: ${audit.sitemapOk ? 'found' : 'missing'} · Pages crawled: ${audit.pages.length} · Checked: ${audit.checkedAt}`,
    );
    out.push('Rules: title 30–65 chars, description 70–160 chars, canonical on the same host, og:image present, exactly one h1, no noindex, alt on every img, response under 1800 ms.\n');
    out.push('### Issue summary');
    out.push(table(['Issue', 'Pages'], [...issues].sort((a, b) => b[1] - a[1])));
    out.push('### Every page');
    out.push(
      table(
        ['Path', 'Status', 'ms', 'Title (chars)', 'Description (chars)', 'Canonical', 'og:image', 'h1', 'Issues'],
        audit.pages.map((pg) => [
          new URL(pg.url).pathname,
          pg.status,
          pg.ms,
          pg.title ? `${pg.title} (${pg.title.length})` : null,
          pg.description ? `${pg.description} (${pg.description.length})` : null,
          pg.canonical,
          pg.ogImage ? 'yes' : 'no',
          pg.h1,
          pg.issues.join('; ') || 'clean',
        ]),
      ),
    );
  }
  return out.join('\n');
}
