'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChartLine, Table } from '@phosphor-icons/react';

type Point = { t: string; visitors: number; pageviews: number };

const SERIES = [
  { key: 'visitors', label: 'Visitors', color: '#257de0' },
  { key: 'pageviews', label: 'Pageviews', color: '#f47230' },
] as const;

type Key = (typeof SERIES)[number]['key'];

function niceMax(v: number) {
  if (v <= 4) return 4;
  const raw = v / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return Math.ceil(v / step) * step;
}

function label(t: string, hourly: boolean, long = false) {
  const d = new Date(`${t}:00`);
  if (hourly) {
    const h = d.toLocaleTimeString('en', { hour: 'numeric' });
    return long ? `${d.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })}, ${h}` : h;
  }
  return d.toLocaleDateString('en', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
}

export default function TrendChart({ data, hourly }: { data: Point[]; hourly: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<Key>>(new Set());
  const [table, setTable] = useState(false);
  const h = 330;
  const pad = { l: 44, r: 24, t: 14, b: 30 };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const visible = SERIES.filter((s) => !hidden.has(s.key));
  const max = useMemo(
    () => niceMax(Math.max(1, ...data.flatMap((d) => visible.map((s) => d[s.key])))),
    [data, visible],
  );
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const path = (k: Key, pts = data, off = 0) =>
    pts.map((d, i) => `${i ? 'L' : 'M'}${x(i + off).toFixed(1)} ${y(d[k]).toFixed(1)}`).join('');
  const done = data.length > 2 ? data.slice(0, -1) : data;
  const tail = data.length > 2 ? data.slice(-2) : [];
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 78))));

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = Math.round(((px - 0) / r.width) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  }

  const toggle = (k: Key) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else if (next.size < SERIES.length - 1) next.add(k);
      return next;
    });

  const hp = hover === null ? null : data[hover];
  const tipLeft = hover === null ? 0 : Math.min(Math.max(x(hover) - 80, 0), w - 168);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {SERIES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => toggle(s.key)}
              aria-pressed={!hidden.has(s.key)}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-bold transition ${
                hidden.has(s.key) ? 'text-ink-3 line-through decoration-ink-3/60' : 'text-ink ring-1 ring-line'
              }`}
            >
              <span className="h-[3px] w-3.5 rounded-full" style={{ background: hidden.has(s.key) ? '#c9c9c2' : s.color }} />
              {s.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTable((v) => !v)}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold text-ink-2 ring-1 ring-line transition hover:bg-bg"
        >
          {table ? <ChartLine size={15} weight="bold" /> : <Table size={15} weight="bold" />}
          {table ? 'Chart' : 'Table'}
        </button>
      </div>
      <div className="-mt-1 mb-2 text-[11.5px] font-semibold text-ink-3">
        Dashed segment is the current {hourly ? 'hour' : 'day'}, still in progress
      </div>

      {table ? (
        <div className="max-h-[280px] overflow-auto rounded-xl ring-1 ring-line">
          <table className="tnum w-full text-[13px]">
            <thead className="sticky top-0 bg-white text-left text-[11.5px] font-bold tracking-wide text-ink-3 uppercase">
              <tr>
                <th className="px-4 py-2.5">{hourly ? 'Hour' : 'Day'}</th>
                <th className="px-4 py-2.5 text-right">Visitors</th>
                <th className="px-4 py-2.5 text-right">Pageviews</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.t} className="border-t border-line">
                  <td className="px-4 py-2 text-ink-2">{label(d.t, hourly, true)}</td>
                  <td className="px-4 py-2 text-right font-bold">{d.visitors.toLocaleString('en')}</td>
                  <td className="px-4 py-2 text-right font-bold">{d.pageviews.toLocaleString('en')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrap} className="relative">
          <svg width={w} height={h} className="block" role="img" aria-label="Visitors and pageviews over time">
            <defs>
              <linearGradient id="tc-blue" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#257de0" stopOpacity="0.16" />
                <stop offset="1" stopColor="#257de0" stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="#efefea" strokeDasharray={t ? '3 4' : undefined} />
                <text x={pad.l - 10} y={y(t) + 4} textAnchor="end" className="tnum fill-ink-3 text-[11px] font-semibold">
                  {t >= 1000 ? `${+(t / 1000).toFixed(1)}k` : +t.toFixed(1)}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % every === 0 ? (
                <text key={d.t} x={x(i)} y={h - 8} textAnchor={i === data.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} className="fill-ink-3 text-[11px] font-semibold">
                  {label(d.t, hourly)}
                </text>
              ) : null,
            )}
            {!hidden.has('visitors') && data.length > 1 && (
              <path d={`${path('visitors')}L${x(data.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="url(#tc-blue)" />
            )}
            {visible.map((s) => (
              <g key={s.key}>
                <path d={path(s.key, done)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {tail.length > 0 && (
                  <path d={path(s.key, tail, data.length - 2)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />
                )}
              </g>
            ))}
            {hover !== null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="#111110" strokeOpacity={0.18} />
                {visible.map((s) => (
                  <circle key={s.key} cx={x(hover)} cy={y(data[hover][s.key])} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />
                ))}
              </g>
            )}
            <rect
              x={pad.l}
              y={pad.t}
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
            />
          </svg>
          {hp && (
            <div
              className="pointer-events-none absolute top-1 w-[168px] rounded-xl bg-ink px-3.5 py-3 text-white shadow-xl"
              style={{ left: tipLeft }}
            >
              <div className="text-[11.5px] font-semibold text-white/60">{label(hp.t, hourly, true)}</div>
              {visible.map((s) => (
                <div key={s.key} className="mt-1.5 flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="tnum font-extrabold">{hp[s.key].toLocaleString('en')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
