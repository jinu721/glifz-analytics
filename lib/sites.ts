export type Site = { id: string; name: string; origins: string[]; url: string };

const DEFAULT_SITES =
  'glifz.com|Glifz|https://glifz.com,https://www.glifz.com' +
  (process.env.NODE_ENV === 'production' ? '' : ',http://localhost:3001,http://127.0.0.1:3001');

export const SITES: Site[] = (process.env.SITES ?? DEFAULT_SITES)
  .split(';')
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => {
    const [id, name, origins] = entry.split('|');
    const list = (origins ?? '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
    return { id: id.trim(), name: (name ?? id).trim(), origins: list, url: list[0] ?? `https://${id.trim()}` };
  });

export function siteForOrigin(origin: string | null): Site | null {
  if (!origin) return null;
  const clean = origin.replace(/\/$/, '');
  return SITES.find((s) => s.origins.includes(clean)) ?? null;
}

export function siteById(id: string | undefined | null): Site {
  return SITES.find((s) => s.id === id) ?? SITES[0];
}
