'use client';

import { useState, type ReactNode } from 'react';

export default function Tabs({ title, tabs }: { title: string; tabs: { id: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <section className="min-w-0 rounded-[22px] bg-card p-5 shadow-[0_1px_0_rgba(0,0,0,0.03)] ring-1 ring-black/[0.045] sm:p-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14.5px] font-extrabold tracking-[-0.01em]">{title}</h2>
        <div role="tablist" className="flex rounded-full bg-bg p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={t.id === current.id}
              onClick={() => setActive(t.id)}
              className={`rounded-full px-3 py-1 text-[12.5px] font-bold transition ${
                t.id === current.id ? 'bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <div role="tabpanel">{current.content}</div>
    </section>
  );
}
