import 'server-only';
import postgres from 'postgres';

type Sql = ReturnType<typeof postgres>;

const globalDb = globalThis as unknown as { glifzSql?: Sql; glifzSchema?: Promise<void> };

export function db(): Sql {
  if (!globalDb.glifzSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    globalDb.glifzSql = postgres(url, {
      max: 4,
      idle_timeout: 10,
      connect_timeout: 10,
      prepare: false,
      onnotice: () => {},
      connection: {
        application_name: 'glifz-analytics',
        statement_timeout: 15000,
        lock_timeout: 5000,
        idle_in_transaction_session_timeout: 15000,
      },
      ssl: /localhost|127\.0\.0\.1|\/tmp/.test(url) ? false : 'require',
    });
  }
  return globalDb.glifzSql;
}

export function ready(): Promise<void> {
  if (!globalDb.glifzSchema) {
    globalDb.glifzSchema = migrate().catch((err) => {
      globalDb.glifzSchema = undefined;
      throw err;
    });
  }
  return globalDb.glifzSchema;
}

const SCHEMA_VERSION = 2;

async function migrate() {
  const sql = db();
  const [current] = await sql<{ ok: boolean }[]>`
    select exists (
      select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = current_schema() and c.relname = 'schema_meta'
    ) as ok`;
  if (current.ok) {
    const [row] = await sql<{ version: number }[]>`select max(version)::int as version from schema_meta`;
    if ((row?.version ?? 0) >= SCHEMA_VERSION) return;
  }
  await sql.unsafe(`
    create table if not exists pageviews (
      id bigserial primary key,
      pid text not null unique,
      site text not null,
      ts timestamptz not null default now(),
      path text not null,
      title text,
      referrer text,
      referrer_host text,
      utm_source text,
      utm_medium text,
      utm_campaign text,
      utm_term text,
      utm_content text,
      country text,
      region text,
      city text,
      device text,
      browser text,
      os text,
      lang text,
      screen_w int,
      visitor text not null,
      session text not null,
      is_new boolean not null default false,
      duration_ms int not null default 0
    );
    create index if not exists pageviews_site_ts_idx on pageviews (site, ts);
    create index if not exists pageviews_session_idx on pageviews (session);

    create table if not exists vitals (
      id bigserial primary key,
      site text not null,
      ts timestamptz not null default now(),
      path text not null,
      name text not null,
      value double precision not null,
      rating text,
      device text
    );
    create index if not exists vitals_site_ts_idx on vitals (site, ts);

    create table if not exists admin_otps (
      id bigserial primary key,
      email text not null,
      code_hash text not null,
      expires_at timestamptz not null,
      attempts int not null default 0,
      used_at timestamptz,
      created_at timestamptz not null default now(),
      ip text
    );
    create index if not exists admin_otps_email_idx on admin_otps (email, created_at desc);

    create table if not exists admin_sessions (
      id text primary key,
      email text not null,
      ua_hash text not null,
      ip text,
      created_at timestamptz not null default now(),
      last_seen_at timestamptz not null default now(),
      expires_at timestamptz not null,
      revoked_at timestamptz
    );

    create table if not exists admin_attempts (
      id bigserial primary key,
      kind text not null,
      key text not null,
      ts timestamptz not null default now()
    );
    create index if not exists admin_attempts_idx on admin_attempts (kind, key, ts);

    create table if not exists admin_logins (
      id bigserial primary key,
      email text not null,
      ip text,
      country text,
      ua text,
      success boolean not null,
      reason text,
      ts timestamptz not null default now()
    );

    create table if not exists schema_meta (
      version int primary key,
      applied_at timestamptz not null default now()
    );

    do $$
    declare t text;
    begin
      foreach t in array array['pageviews','vitals','admin_otps','admin_sessions','admin_attempts','admin_logins','schema_meta'] loop
        execute format('alter table %I enable row level security', t);
        if exists (select 1 from pg_roles where rolname = 'anon') then
          execute format('revoke all on %I from anon, authenticated', t);
        end if;
      end loop;
    end $$;
  `);
  await sql`insert into schema_meta (version) values (${SCHEMA_VERSION}) on conflict do nothing`;
}
