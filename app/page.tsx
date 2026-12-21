import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Browser,
  ChartLineUp,
  CursorClick,
  Devices,
  DoorOpen,
  FileText,
  Gauge,
  GlobeHemisphereEast,
  Lightning,
  LinkSimple,
  MagnifyingGlass,
  MapPin,
  Megaphone,
  ShieldCheck,
  SquaresFour,
  Timer,
  Translate,
  UsersThree,
} from '@phosphor-icons/react/dist/ssr';
import { requireAdmin } from '@/lib/admin/auth';
import { dashboard, RANGES, TZ, type RangeKey } from '@/lib/queries';
import { SITES, siteById } from '@/lib/sites';
import {
  change,
  countryName,
  flag,
  fmtDur,
  fmtInt,
  fmtPct,
  fmtVital,
  languageName,
  timeAgo,
  VITAL_SPEC,
  vitalStatus,
  type VitalName,
} from '@/lib/format';
import TrendChart from '@/components/dash/TrendChart';
import Tabs from '@/components/dash/Tabs';
import Heatmap from '@/components/dash/Heatmap';
import SeoAudit from '@/components/dash/SeoAudit';
import SignOut from '@/components/dash/SignOut';
import ExportMenu from '@/components/dash/ExportMenu';
import AutoRefresh from '@/components/dash/AutoRefresh';
import { BarList, Card, Empty, Status, StatusIcon } from '@/components/dash/ui';

export const dynamic = 'force-dynamic';

type Search = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function Dashboard({ searchParams }: { searchParams: Search }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const rangeKey = (typeof sp.range === 'string' && sp.range in RANGES ? sp.range : '7d') as RangeKey;
  const site = siteById(typeof sp.site === 'string' ? sp.site : null);
  const d = await dashboard(site.id, rangeKey);
  const href = (q: { range?: string; site?: string }) =>
    `/?${new URLSearchParams({ site: q.site ?? site.id, range: q.range ?? rangeKey })}`;

  const organic = d.channels.find((c) => c.label === 'Organic search')?.value ?? 0;
  const channelTotal = d.channels.reduce((s, c) => s + c.value, 0);

  return (
    <div className="min-h-dvh pb-16">
      <AutoRefresh seconds={60} />
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/glifz-mark-dark.png" alt="Glifz" width={512} height={263} className="h-6 w-auto" priority />
            <span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-white uppercase">
              Analytics
            </span>
          </Link>
          {SITES.length > 1 ? (
            <nav className="flex rounded-full bg-white p-1 ring-1 ring-line">
              {SITES.map((s) => (
                <Link
                  key={s.id}
                  href={href({ site: s.id })}
                  className={`rounded-full px-3 py-1 text-[12.5px] font-bold ${s.id === site.id ? 'bg-ink text-white' : 'text-ink-2'}`}
                >
                  {s.name}
                </Link>
              ))}
            </nav>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-bold text-ink-2 ring-1 ring-line sm:flex">
              <GlobeHemisphereEast size={14} weight="fill" className="text-blue" />
              {site.id}
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <nav aria-label="Date range" className="flex rounded-full bg-white p-1 ring-1 ring-line">
              {(Object.keys(RANGES) as RangeKey[]).map((k) => (
                <Link
                  key={k}
                  href={href({ range: k })}
                  aria-current={k === rangeKey ? 'page' : undefined}
                  className={`rounded-full px-3 py-1 text-[12.5px] font-bold transition ${
                    k === rangeKey ? 'bg-ink text-white' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {k}
                </Link>
              ))}
            </nav>
            <ExportMenu site={site.id} range={rangeKey} />
            <span className="hidden max-w-[180px] truncate text-[12.5px] font-semibold text-ink-3 md:block">{user.email}</span>
            <SignOut />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 pt-7 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[30px] font-extrabold tracking-[-0.03em] sm:text-[34px]">{site.name} overview</h1>
            <p className="mt-1 text-[14px] text-ink-2">
              {d.range.label} · times in {TZ.replace('_', ' ')} · refreshes every minute
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-full bg-white py-2 pr-4 pl-3 ring-1 ring-line">
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 rounded-full bg-good" style={{ animation: 'ping-soft 1.6s ease-out infinite' }} />
              <span className="relative size-2.5 rounded-full bg-good" />
            </span>
            <span className="tnum text-[14px] font-extrabold">{d.live.now}</span>
            <span className="text-[13px] font-semibold text-ink-2">on site now</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Kpi icon={<UsersThree size={16} weight="fill" />} label="Visitors" value={fmtInt(d.now.visitors)} delta={change(d.now.visitors, d.prev.visitors)} />
          <Kpi icon={<FileText size={16} weight="fill" />} label="Pageviews" value={fmtInt(d.now.pageviews)} delta={change(d.now.pageviews, d.prev.pageviews)} />
          <Kpi icon={<CursorClick size={16} weight="fill" />} label="Visits" value={fmtInt(d.now.sessions)} delta={change(d.now.sessions, d.prev.sessions)} />
          <Kpi icon={<DoorOpen size={16} weight="fill" />} label="Bounce rate" value={fmtPct(d.now.bounce)} delta={change(d.now.bounce, d.prev.bounce)} invert />
          <Kpi icon={<Timer size={16} weight="fill" />} label="Avg. engaged time" value={fmtDur(d.now.engaged)} delta={change(d.now.engaged, d.prev.engaged)} />
          <Kpi icon={<SquaresFour size={16} weight="fill" />} label="Views per visit" value={d.now.perSession.toFixed(1)} delta={change(d.now.perSession, d.prev.perSession)} />
        </div>

        <div className="mt-3 grid gap-3 xl:grid-cols-[1fr_360px]">
          <Card title="Traffic" icon={<ChartLineUp size={17} weight="fill" />}>
            <TrendChart data={d.series} hourly={d.range.bucket === 'hour'} />
          </Card>
          <div className="grid gap-3">
            <Card title="Channels" icon={<Megaphone size={17} weight="fill" />}>
              <BarList items={d.channels.map((c) => ({ key: c.label, label: c.label, value: c.value, extra: c.extra }))} />
            </Card>
            <Card title="Visitor mix" icon={<UsersThree size={17} weight="fill" />}>
              <Split
                a={{ label: 'New', value: d.now.newShare, color: '#257de0' }}
                b={{ label: 'Returning', value: 1 - d.now.newShare, color: '#f47230' }}
                empty={!d.now.visitors}
              />
            </Card>
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[1.35fr_1fr]">
          <Card title="Top pages" icon={<FileText size={17} weight="fill" />}>
            {d.topPages.length ? (
              <div className="overflow-x-auto">
                <table className="tnum w-full min-w-[460px] text-[13.5px]">
                  <thead className="text-left text-[11px] font-bold tracking-wide text-ink-3 uppercase">
                    <tr>
                      <th className="pb-2 font-bold">Page</th>
                      <th className="pb-2 text-right font-bold">Views</th>
                      <th className="pb-2 text-right font-bold">Visitors</th>
                      <th className="pb-2 text-right font-bold">Avg. time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.topPages.map((p) => {
                      const max = d.topPages[0].views || 1;
                      return (
                        <tr key={p.path} className="border-t border-line">
                          <td className="relative py-2.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[#F1F1EC]">
                                <span className="block h-full rounded-full bg-blue" style={{ width: `${(p.views / max) * 100}%` }} />
                              </span>
                              <a
                                href={`${site.url}${p.path}`}
                                target="_blank"
                                rel="noreferrer"
                                className="truncate font-semibold hover:text-blue"
                              >
                                {p.path}
                              </a>
                            </div>
                          </td>
                          <td className="py-2.5 text-right font-extrabold">{p.views.toLocaleString('en')}</td>
                          <td className="py-2.5 text-right text-ink-2">{p.visitors.toLocaleString('en')}</td>
                          <td className="py-2.5 text-right text-ink-2">{fmtDur(p.dur)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty />
            )}
          </Card>
          <Tabs
            title="Acquisition"
            tabs={[
              {
                id: 'sources',
                label: 'Referrers',
                content: (
                  <BarList
                    items={d.sources.map((s) => ({
                      key: s.label,
                      label: <Source host={s.label} />,
                      value: s.value,
                      extra: s.extra,
                    }))}
                  />
                ),
              },
              {
                id: 'entry',
                label: 'Entry pages',
                content: (
                  <BarList unit="Visits" items={d.entryPages.map((p) => ({ key: p.label, label: p.label, value: p.value }))} />
                ),
              },
            ]}
          />
        </div>

        <Card title="UTM campaigns" icon={<LinkSimple size={17} weight="bold" />} className="mt-3">
          {d.campaigns.length ? (
            <div className="overflow-x-auto">
              <table className="tnum w-full min-w-[560px] text-[13.5px]">
                <thead className="text-left text-[11px] font-bold tracking-wide text-ink-3 uppercase">
                  <tr>
                    <th className="pb-2">Source</th>
                    <th className="pb-2">Medium</th>
                    <th className="pb-2">Campaign</th>
                    <th className="pb-2 text-right">Visitors</th>
                    <th className="pb-2 text-right">Views</th>
                  </tr>
                </thead>
                <tbody>
                  {d.campaigns.map((c, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="py-2.5 font-bold">{c.source}</td>
                      <td className="py-2.5">
                        {c.medium ? <span className="rounded-full px-2.5 py-0.5 text-[12px] font-bold ring-1 ring-line">{c.medium}</span> : <span className="text-ink-3">—</span>}
                      </td>
                      <td className="py-2.5 text-ink-2">{c.campaign ?? '—'}</td>
                      <td className="py-2.5 text-right font-extrabold">{c.visitors.toLocaleString('en')}</td>
                      <td className="py-2.5 text-right text-ink-2">{c.views.toLocaleString('en')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty text="No UTM-tagged visits yet. Add ?utm_source=…&utm_medium=…&utm_campaign=… to links you share." />
          )}
        </Card>

        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          <Tabs
            title="Locations"
            tabs={[
              {
                id: 'countries',
                label: 'Countries',
                content: (
                  <BarList
                    items={d.countries.map((c) => ({
                      key: c.label,
                      label: (
                        <span className="flex items-center gap-2">
                          <span className="text-[16px] leading-none">{flag(c.label)}</span>
                          {countryName(c.label)}
                        </span>
                      ),
                      value: c.value,
                      extra: c.extra,
                    }))}
                  />
                ),
              },
              {
                id: 'cities',
                label: 'Cities',
                content: (
                  <BarList
                    items={d.cities.map((c) => ({
                      key: c.label,
                      label: (
                        <span className="flex items-center gap-2">
                          <MapPin size={14} weight="fill" className="text-ink-3" />
                          {c.label}
                        </span>
                      ),
                      value: c.value,
                      extra: c.extra,
                    }))}
                  />
                ),
              },
              {
                id: 'lang',
                label: 'Languages',
                content: (
                  <BarList
                    items={d.languages.map((c) => ({
                      key: c.label,
                      label: (
                        <span className="flex items-center gap-2">
                          <Translate size={14} weight="bold" className="text-ink-3" />
                          {languageName(c.label)}
                        </span>
                      ),
                      value: c.value,
                      extra: c.extra,
                    }))}
                  />
                ),
              },
            ]}
          />
          <Tabs
            title="Technology"
            tabs={[
              { id: 'device', label: 'Devices', content: <BarList items={d.devices.map((c) => ({ key: c.label, label: <Labeled icon={<Devices size={14} weight="fill" />} text={c.label} />, value: c.value, extra: c.extra }))} /> },
              { id: 'browser', label: 'Browsers', content: <BarList items={d.browsers.map((c) => ({ key: c.label, label: <Labeled icon={<Browser size={14} weight="fill" />} text={c.label} />, value: c.value, extra: c.extra }))} /> },
              { id: 'os', label: 'OS', content: <BarList items={d.systems.map((c) => ({ key: c.label, label: c.label, value: c.value, extra: c.extra }))} /> },
            ]}
          />
          <Card title="When people visit" icon={<Timer size={17} weight="fill" />}>
            {d.heatmap.length ? <Heatmap cells={d.heatmap} /> : <Empty />}
          </Card>
        </div>

        <Card
          title="Core Web Vitals"
          icon={<Gauge size={17} weight="fill" />}
          className="mt-3"
          action={<span className="text-[12px] font-semibold text-ink-3">75th percentile of real visits</span>}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(VITAL_SPEC) as VitalName[]).map((name) => {
              const v = d.webVitals.find((x) => x.name === name);
              const spec = VITAL_SPEC[name];
              const s = v ? vitalStatus(name, v.p75) : null;
              return (
                <div key={name} className="rounded-2xl p-4 ring-1 ring-line">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-extrabold">{name}</span>
                    {s && <Status s={s} />}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-ink-3">{spec.label}</div>
                  <div className="tnum mt-3 text-[26px] font-extrabold tracking-[-0.02em]">{v ? fmtVital(name, v.p75) : '—'}</div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ECECE6]">
                    <div className="h-full rounded-full bg-good" style={{ width: `${(v?.good ?? 0) * 100}%` }} />
                  </div>
                  <div className="tnum mt-2 flex justify-between text-[11.5px] text-ink-3">
                    <span>{v ? `${Math.round(v.good * 100)}% good` : 'No samples'}</span>
                    <span>{v ? `${v.n.toLocaleString('en')} samples` : ''}</span>
                  </div>
                  <div className="tnum mt-1 text-[11px] text-ink-3">
                    Good ≤ {fmtVital(name, spec.good)} · Poor &gt; {fmtVital(name, spec.poor)}
                  </div>
                </div>
              );
            })}
          </div>
          {d.slow.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 flex items-center gap-2 text-[12px] font-bold tracking-wide text-ink-3 uppercase">
                <Lightning size={14} weight="fill" /> Slowest pages by LCP
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {d.slow.map((p) => {
                  const s = vitalStatus('LCP', p.p75);
                  return (
                    <li key={p.path} className="flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-line">
                      <StatusIcon s={s} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.path}</span>
                      <span className="tnum text-[13px] font-extrabold">{fmtVital('LCP', p.p75)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>

        <Card title="Search & SEO" icon={<MagnifyingGlass size={17} weight="bold" />} className="mt-3">
          <div className="mb-4 grid gap-3 md:grid-cols-[260px_1fr]">
            <div className="rounded-2xl p-4 ring-1 ring-line">
              <div className="text-[11.5px] font-bold tracking-wide text-ink-3 uppercase">Organic search share</div>
              <div className="tnum mt-1.5 text-[30px] font-extrabold tracking-[-0.02em]">
                {channelTotal ? fmtPct(organic / channelTotal) : '—'}
              </div>
              <div className="tnum text-[12.5px] text-ink-2">{organic.toLocaleString('en')} visitors from search engines</div>
            </div>
            <div className="rounded-2xl p-4 ring-1 ring-line">
              <div className="mb-2 text-[11.5px] font-bold tracking-wide text-ink-3 uppercase">Search engines</div>
              {d.searchEngines.length ? (
                <div className="flex flex-wrap gap-2">
                  {d.searchEngines.map((s) => (
                    <span key={s.label} className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1.5 text-[13px] font-bold ring-1 ring-line">
                      <Source host={s.label} />
                      <span className="tnum text-ink-2">{s.value}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-ink-3">No search engine visits in this range yet.</p>
              )}
            </div>
          </div>
          <SeoAudit site={site.id} />
        </Card>

        <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
          <Card title="Live now" icon={<Lightning size={17} weight="fill" />}>
            {d.live.pages.length ? (
              <BarList unit="Visitors" items={d.live.pages.map((p) => ({ key: p.label, label: p.label, value: p.value }))} />
            ) : (
              <Empty text="Nobody on the site in the last 5 minutes." />
            )}
          </Card>
          <Card title="Recent sign-ins" icon={<ShieldCheck size={17} weight="fill" />}>
            {d.signins.length ? (
              <ul className="divide-y divide-line">
                {d.signins.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 py-2.5 text-[13px]">
                    <StatusIcon s={s.success ? 'good' : 'bad'} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{s.email}</span>
                    <span className="hidden text-ink-3 sm:block">{s.success ? 'Signed in' : s.reason}</span>
                    <span className="tnum hidden text-ink-3 md:block">
                      {s.country ? `${flag(s.country)} ` : ''}
                      {s.ip}
                    </span>
                    <span className="tnum w-16 text-right text-ink-3">{timeAgo(s.ts)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="No sign-ins recorded." />
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}

function Kpi({ icon, label, value, delta, invert }: { icon: ReactNode; label: string; value: string; delta: number | null; invert?: boolean }) {
  const up = (delta ?? 0) > 0;
  const better = delta === null || delta === 0 ? null : invert ? !up : up;
  return (
    <div className="rounded-[20px] bg-white p-4 ring-1 ring-line sm:p-5" style={{ animation: 'rise .45s cubic-bezier(.2,.7,.2,1) both' }}>
      <div className="flex items-center gap-2 text-[12.5px] font-bold text-ink-2">
        <span className="text-ink-3">{icon}</span>
        {label}
      </div>
      <div className="tnum mt-2.5 text-[28px] leading-none font-extrabold tracking-[-0.03em]">{value}</div>
      <div className="mt-2.5 h-5">
        {delta === null ? (
          <span className="text-[12px] font-semibold text-ink-3">New this period</span>
        ) : delta === 0 ? (
          <span className="text-[12px] font-semibold text-ink-3">No change</span>
        ) : (
          <span
            className="tnum inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[12px] font-bold"
            style={{ color: better ? '#087a1a' : '#c02f30', background: better ? '#EAF8EC' : '#FDECEC' }}
          >
            {up ? <ArrowUpRight size={12} weight="bold" /> : <ArrowDownRight size={12} weight="bold" />}
            {Math.abs(delta * 100).toFixed(Math.abs(delta) < 0.1 ? 1 : 0)}%
            <span className="ml-1 font-semibold text-ink-3">vs prev.</span>
          </span>
        )}
      </div>
    </div>
  );
}

function Split({
  a,
  b,
  empty,
}: {
  a: { label: string; value: number; color: string };
  b: { label: string; value: number; color: string };
  empty: boolean;
}) {
  if (empty) return <Empty />;
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
        <span className="rounded-l-full" style={{ width: `${a.value * 100}%`, background: a.color }} />
        <span className="rounded-r-full" style={{ width: `${b.value * 100}%`, background: b.color }} />
      </div>
      <div className="mt-3 flex justify-between text-[13px]">
        {[a, b].map((x) => (
          <span key={x.label} className="flex items-center gap-2 font-semibold text-ink-2">
            <span className="size-2.5 rounded-full" style={{ background: x.color }} />
            {x.label}
            <span className="tnum font-extrabold text-ink">{fmtPct(x.value)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Labeled({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="text-ink-3">{icon}</span>
      {text}
    </span>
  );
}

function Source({ host }: { host: string }) {
  if (host === '(direct)')
    return (
      <span className="flex items-center gap-2">
        <span className="grid size-[18px] place-items-center rounded-[5px] bg-[#EEEEE9] text-ink-3">
          <CursorClick size={11} weight="fill" />
        </span>
        Direct / none
      </span>
    );
  return (
    <span className="flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`}
        alt=""
        width={18}
        height={18}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="size-[18px] rounded-[5px] bg-[#EEEEE9]"
      />
      {host}
    </span>
  );
}
