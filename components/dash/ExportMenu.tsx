'use client';

import { useEffect, useRef, useState } from 'react';
import { CircleNotch, DownloadSimple, FileCode, FileText } from '@phosphor-icons/react';

const OPTIONS = [
  { format: 'md', label: 'Report (.md)', hint: 'Readable summary with SEO audit — best to share for review', Icon: FileText },
  { format: 'json', label: 'Raw data (.json)', hint: 'Every number on this page plus the SEO crawl', Icon: FileCode },
] as const;

export default function ExportMenu({ site, range }: { site: string; range: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  async function download(format: string) {
    setBusy(format);
    setError(false);
    try {
      const res = await fetch(`/api/export?${new URLSearchParams({ site, range, format })}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const name = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? `analytics.${format}`;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-bold text-ink-2 ring-1 ring-line transition hover:text-ink"
      >
        {busy ? <CircleNotch size={15} className="animate-spin" /> : <DownloadSimple size={15} weight="bold" />}
        Export
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[300px] rounded-2xl bg-white p-1.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.25)] ring-1 ring-line">
          <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold tracking-wide text-ink-3 uppercase">Export {range}</p>
          {OPTIONS.map(({ format, label, hint, Icon }) => (
            <button
              key={format}
              type="button"
              disabled={!!busy}
              onClick={() => download(format)}
              className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#f6f6f3] disabled:opacity-60"
            >
              <span className="mt-0.5 text-ink">
                {busy === format ? <CircleNotch size={17} className="animate-spin" /> : <Icon size={17} weight="fill" />}
              </span>
              <span>
                <span className="block text-[13.5px] font-bold text-ink">{label}</span>
                <span className="block text-[12px] leading-snug text-ink-2">{busy === format ? 'Crawling pages and building…' : hint}</span>
              </span>
            </button>
          ))}
          {error && <p className="px-3 pt-1 pb-2 text-[12px] font-semibold text-bad">Export failed. Try again.</p>}
        </div>
      )}
    </div>
  );
}
