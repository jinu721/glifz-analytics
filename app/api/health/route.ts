import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const has = (k: string) => (process.env[k] ?? '').trim().length > 0;

export async function GET() {
  let database: 'ok' | 'not configured' | 'unreachable' = 'not configured';
  if (has('DATABASE_URL')) {
    try {
      await Promise.race([
        db()`select 1`,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
      ]);
      database = 'ok';
    } catch (err) {
      console.error('[health] database check failed', err);
      database = 'unreachable';
    }
  }
  const body = {
    deployment: {
      env: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
    },
    config: {
      DATABASE_URL: has('DATABASE_URL'),
      ADMIN_SESSION_SECRET: (process.env.ADMIN_SESSION_SECRET ?? '').length >= 32,
      RESEND_API_KEY: has('RESEND_API_KEY'),
      ADMIN_MAIL_FROM: has('ADMIN_MAIL_FROM'),
    },
    database,
  };
  const ok = database === 'ok' && body.config.ADMIN_SESSION_SECRET;
  return Response.json(body, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
