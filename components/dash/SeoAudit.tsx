'use client';

import { useState } from 'react';
import { ArrowClockwise, CaretDown, CircleNotch, MagnifyingGlass } from '@phosphor-icons/react';
import type { AuditPage } from '@/app/api/seo-audit/route';
import { Status } from '@/components/dash/ui';

type Result = { origin: string; robotsOk: boolean; sitemapOk: boolean; pages: AuditPage[]; checkedAt: string };

export default function SeoAudit({ site }: { site: string }) {
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/seo-audit?site=${encodeURIComponent(site)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      setError('The audit could not reach the site. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const total = data?.pages.length ?? 0;
  const clean = data?.pages.filter((p) => !p.issues.length).length ?? 0;
  const score = total ? Math.round((clean / total) * 100) : 0;
  const scoreState = score >= 90 ? 'good' : score >= 60 ? 'warn' : 'bad';

  return (
    <div>
      {!data ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl p-5 ring-1 ring-line sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[14px] font-extrabold">On-page SEO audit</div>
            <p className="mt-1 max-w-[520px] text-[13px] leading-relaxed text-ink-2">
              Crawls every URL in the sitemap and checks status, title and description length, canonical, og:image, h1,
              noindex, image alt text and response time.
            </p>
            {error && <p className="mt-2 text-[13px] font-semibold text-bad">{error}</p>}
          </div>
          <button
            type="button"
            onClick={run}
            disabled={busy}
            className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] font-bold text-white transition hover:bg-black disabled:opacity-50"
          >
            {busy ? <CircleNotch size={16} className="animate-spin" /> : <MagnifyingGlass size={16} weight="bold" />}
            {busy ? 'Crawling…' : 'Run audit'}
          </button>
        </div>
      ) : (
        <div>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Health score" value={`${score}`} suffix="/100" status={scoreState} />
            <Stat label="Pages crawled" value={String(total)} />
            <Stat label="robots.txt" value={data.robotsOk ? 'Found' : 'Missing'} status={data.robotsOk ? 'good' : 'bad'} />
            <Stat label="sitemap.xml" value={data.sitemapOk ? 'Found' : 'Missing'} status={data.sitemapOk ? 'good' : 'bad'} />
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
            {data.pages.map((p) => {
              const path = p.url.replace(data.origin, '') || '/';
              const isOpen = open === p.url;
              return (
                <li key={p.url}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : p.url)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#F7F7F4]"
                  >
                    <Status s={p.issues.length === 0 ? 'good' : p.status !== 200 || p.noindex ? 'bad' : 'warn'} />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{path}</span>
                    <span className="tnum hidden text-[12px] text-ink-3 sm:block">{p.ms} ms</span>
                    <span className="tnum text-[12px] font-bold text-ink-2">
                      {p.issues.length ? `${p.issues.length} issue${p.issues.length > 1 ? 's' : ''}` : 'Clean'}
                    </span>
                    <CaretDown size={14} weight="bold" className={`text-ink-3 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="grid gap-3 border-t border-line px-4 py-4 text-[12.5px] sm:grid-cols-2">
                      <Field k="Title" v={p.title} n={p.title?.length} />
                      <Field k="Description" v={p.description} n={p.description?.length} />
                      <Field k="Canonical" v={p.canonical} />
                      <Field k="HTTP status" v={String(p.status || 'failed')} />
                      {p.issues.length > 0 && (
                        <div className="sm:col-span-2">
                          <div className="mb-1.5 font-bold text-ink-3 uppercase">Issues</div>
                          <ul className="flex flex-wrap gap-1.5">
                            {p.issues.map((i) => (
                              <li key={i} className="rounded-full px-2.5 py-1 font-semibold ring-1 ring-line">
                                {i}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex items-center justify-between text-[12px] text-ink-3">
            <span>Checked {new Date(data.checkedAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</span>
            <button type="button" onClick={run} disabled={busy} className="flex items-center gap-1.5 font-bold text-blue hover:underline">
              {busy ? <CircleNotch size={13} className="animate-spin" /> : <ArrowClockwise size={13} weight="bold" />}
              Run again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, suffix, status }: { label: string; value: string; suffix?: string; status?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className="rounded-2xl p-4 ring-1 ring-line">
      <div className="text-[11.5px] font-bold tracking-wide text-ink-3 uppercase">{label}</div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="tnum text-[22px] font-extrabold tracking-[-0.02em]">
          {value}
          {suffix && <span className="text-[13px] font-bold text-ink-3">{suffix}</span>}
        </span>
        {status && <Status s={status} />}
      </div>
    </div>
  );
}

function Field({ k, v, n }: { k: string; v: string | null; n?: number }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 font-bold text-ink-3 uppercase">
        {k}
        {n !== undefined && <span className="tnum ml-1.5 normal-case">· {n} chars</span>}
      </div>
      <div className="break-words text-ink">{v ?? <span className="text-bad">Missing</span>}</div>
    </div>
  );
}
