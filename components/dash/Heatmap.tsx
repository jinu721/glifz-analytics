'use client';

import { useState } from 'react';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RAMP = ['#F3F3EF', '#DCEAFB', '#B4D3F6', '#82B5EE', '#4F93E6', '#257de0', '#1A5FB0'];

export default function Heatmap({ cells }: { cells: { dow: number; hour: number; n: number }[] }) {
  const [tip, setTip] = useState<{ d: number; h: number; n: number } | null>(null);
  const grid = new Map(cells.map((c) => [`${c.dow}-${c.hour}`, c.n]));
  const max = Math.max(1, ...cells.map((c) => c.n));
  const step = (n: number) => (n === 0 ? 0 : Math.min(RAMP.length - 1, 1 + Math.floor((n / max) * (RAMP.length - 1.001))));
  const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);
  return (
    <div>
      <div className="relative">
        <div className="grid grid-cols-[30px_repeat(24,minmax(0,1fr))] gap-[2px]">
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center text-[10px] font-bold text-ink-3">
              {h % 6 === 0 ? hourLabel(h) : ''}
            </span>
          ))}
          {DAYS.map((day, di) => (
            <div key={day} className="contents">
              <span className="self-center text-[11px] font-bold text-ink-3">{day}</span>
              {Array.from({ length: 24 }, (_, h) => {
                const n = grid.get(`${di + 1}-${h}`) ?? 0;
                return (
                  <button
                    key={h}
                    type="button"
                    aria-label={`${day} ${hourLabel(h)}: ${n} pageviews`}
                    onPointerEnter={() => setTip({ d: di, h, n })}
                    onPointerLeave={() => setTip(null)}
                    onFocus={() => setTip({ d: di, h, n })}
                    onBlur={() => setTip(null)}
                    className="aspect-square rounded-[3px] outline-none transition hover:ring-2 hover:ring-ink/70 focus-visible:ring-2 focus-visible:ring-ink"
                    style={{ background: RAMP[step(n)] }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-[12px]">
        <span className="tnum h-5 font-semibold text-ink-2">
          {tip ? `${DAYS[tip.d]} ${hourLabel(tip.h)}–${hourLabel((tip.h + 1) % 24)} · ${tip.n.toLocaleString('en')} pageviews` : 'Hover a cell for details'}
        </span>
        <span className="flex items-center gap-1.5 text-ink-3">
          Less
          {RAMP.map((c) => (
            <span key={c} className="size-3 rounded-[3px]" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
