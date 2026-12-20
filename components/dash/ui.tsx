import type { ReactNode } from 'react';

export function Card({
  title,
  icon,
  action,
  className = '',
  children,
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`min-w-0 rounded-[22px] bg-card p-5 shadow-[0_1px_0_rgba(0,0,0,0.03)] ring-1 ring-black/[0.045] sm:p-6 ${className}`}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[14.5px] font-extrabold tracking-[-0.01em]">
          {icon && <span className="text-ink-3">{icon}</span>}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Empty({ text = 'No data in this range yet.' }: { text?: string }) {
  return (
    <div className="grid min-h-[120px] place-items-center rounded-2xl bg-[#FAFAF8] px-4 text-center text-[13px] text-ink-3">
      {text}
    </div>
  );
}

export type BarItem = { key: string; label: ReactNode; value: number; extra?: number; hint?: string };

export function BarList({
  items,
  unit = 'Visitors',
  extraUnit = 'Views',
  color = '#257de0',
  tint = '#EAF2FC',
}: {
  items: BarItem[];
  unit?: string;
  extraUnit?: string;
  color?: string;
  tint?: string;
}) {
  if (!items.length) return <Empty />;
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0);
  return (
    <div>
      <div className="mb-2 flex justify-between px-1 text-[11px] font-bold tracking-wide text-ink-3 uppercase">
        <span />
        <span>{unit}</span>
      </div>
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.key} className="group relative">
            <div className="relative flex h-9 items-center justify-between gap-3 overflow-hidden rounded-[10px] px-3 transition group-hover:bg-[#FAFAF8]">
              <span
                className="absolute inset-y-0 left-0 rounded-[10px] transition-[width] duration-700"
                style={{ width: `${Math.max(2, (it.value / max) * 100)}%`, background: tint }}
              />
              <span
                className="absolute inset-y-[9px] left-0 w-[3px] rounded-r-full"
                style={{ background: color }}
              />
              <span className="relative min-w-0 truncate text-[13.5px] font-semibold text-ink">{it.label}</span>
              <span className="tnum relative shrink-0 text-[13.5px] font-extrabold">{it.value.toLocaleString('en')}</span>
            </div>
            <div className="pointer-events-none absolute right-2 bottom-full z-10 mb-1 hidden min-w-[150px] rounded-xl bg-ink px-3 py-2.5 text-[12px] text-white shadow-xl group-hover:block">
              {it.hint && <div className="mb-1 max-w-[260px] truncate font-semibold text-white/60">{it.hint}</div>}
              <div className="flex justify-between gap-4">
                <span>{unit}</span>
                <span className="tnum font-extrabold">{it.value.toLocaleString('en')}</span>
              </div>
              {it.extra !== undefined && (
                <div className="flex justify-between gap-4">
                  <span>{extraUnit}</span>
                  <span className="tnum font-extrabold">{it.extra.toLocaleString('en')}</span>
                </div>
              )}
              <div className="flex justify-between gap-4 text-white/60">
                <span>Share</span>
                <span className="tnum font-bold">{total ? Math.round((it.value / total) * 100) : 0}%</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Status({ s }: { s: 'good' | 'warn' | 'bad' }) {
  const map = {
    good: { c: '#0aac23', bg: '#EAF8EC', t: 'Good' },
    warn: { c: '#9a6a00', bg: '#FFF6DC', t: 'Needs work' },
    bad: { c: '#dc3c3d', bg: '#FDECEC', t: 'Poor' },
  }[s];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-bold"
      style={{ color: map.c, background: map.bg }}
    >
      <StatusIcon s={s} />
      {map.t}
    </span>
  );
}

export function StatusIcon({ s }: { s: 'good' | 'warn' | 'bad' }) {
  if (s === 'good')
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <circle cx="6" cy="6" r="6" fill="#0aac23" />
        <path d="M3.4 6.2l1.7 1.7 3.5-3.6" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (s === 'warn')
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <path d="M6 .8l5.4 9.6H.6z" fill="#fbb315" />
        <path d="M6 4.3v2.6M6 8.6v.1" stroke="#111" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
      <circle cx="6" cy="6" r="6" fill="#dc3c3d" />
      <path d="M4 4l4 4M8 4l-4 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
