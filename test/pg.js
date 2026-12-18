// An in-memory Postgres with a stand-in for Supabase's auth schema and every migration applied.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

export async function database() {
  const db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema extensions; create schema auth; grant usage on schema auth to public;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, encrypted_password text);
create table auth.identities (user_id uuid references auth.users on delete cascade, provider text, identity_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`)
  const dir = new URL('../supabase/migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'))
  // Runs one statement as a user (uid) in a role, like a request through Supabase would.
  const as = async (uid, sql, p, role = 'authenticated') => {
    await db.exec(`set app.uid = '${uid ?? ''}'; set role ${role}`)
    try { return (await db.query(sql, p)).rows } finally { await db.exec('reset role') }
  }
  return { db, as }
}
