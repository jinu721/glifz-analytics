export const fmtInt = (n: number) =>
  n >= 10000 ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : n.toLocaleString('en');

export const fmtPct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

export function fmtDur(sec: number) {
  if (!sec || sec < 1) return '0s';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return s ? `${m}m ${s}s` : `${m}m`;
}

export function change(now: number, prev: number) {
  if (!prev) return now ? null : 0;
  return (now - prev) / prev;
}

const regions = typeof Intl !== 'undefined' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
const languages = typeof Intl !== 'undefined' ? new Intl.DisplayNames(['en'], { type: 'language' }) : null;

export function countryName(code: string) {
  try {
    return regions?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function languageName(code: string) {
  try {
    return languages?.of(code) ?? code;
  } catch {
    return code;
  }
}

export function flag(code: string) {
  if (!/^[A-Za-z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function timeAgo(d: Date) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const VITAL_SPEC = {
  LCP: { label: 'Largest Contentful Paint', good: 2500, poor: 4000, unit: 'ms' },
  INP: { label: 'Interaction to Next Paint', good: 200, poor: 500, unit: 'ms' },
  CLS: { label: 'Cumulative Layout Shift', good: 0.1, poor: 0.25, unit: '' },
  FCP: { label: 'First Contentful Paint', good: 1800, poor: 3000, unit: 'ms' },
  TTFB: { label: 'Time to First Byte', good: 800, poor: 1800, unit: 'ms' },
} as const;

export type VitalName = keyof typeof VITAL_SPEC;

export function vitalStatus(name: VitalName, v: number): 'good' | 'warn' | 'bad' {
  const s = VITAL_SPEC[name];
  return v <= s.good ? 'good' : v <= s.poor ? 'warn' : 'bad';
}

export function fmtVital(name: VitalName, v: number) {
  if (name === 'CLS') return v.toFixed(2);
  return v >= 1000 ? `${(v / 1000).toFixed(2)}s` : `${Math.round(v)}ms`;
}
