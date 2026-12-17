// Runs the real migration in an in-memory Postgres and tries to break the privacy rules.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', O = '00000000-0000-0000-0000-00000000000c', F = '00000000-0000-0000-0000-00000000000f'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; grant usage on schema auth to public;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create table auth.identities (user_id uuid references auth.users on delete cascade, provider text, identity_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`)
await db.exec(readFileSync(new URL('../supabase/migrations/20261216000000_init.sql', import.meta.url), 'utf8'))
await db.exec(`insert into private.admins values ('owner@example.com');
insert into auth.users values ('${A}','a@example.com',now()),('${B}','b@example.com',now()),('${O}','owner@example.com',now()),('${F}','Owner@example.com',now());
insert into auth.identities values ('${A}','google','{"email":"a@example.com"}'),('${O}','google','{"email":"owner@example.com"}'),('${F}','email','{"email":"owner@example.com"}');`)

const as = async (uid, sql, p, role = 'authenticated') => {
  await db.exec(`set app.uid = '${uid ?? ''}'; set role ${role}`)
  try { return (await db.query(sql, p)).rows } finally { await db.exec('reset role') }
}
const no = (p, m) => assert.rejects(p, m)
const join = (u, n) => as(u, 'insert into profiles (name, adult_ok, consent_version) values ($1, true, 1)', [n])
const V = '11111111-1111-1111-1111-111111111111'

test('under-18 and impostor profiles are refused', async () => {
  await no(as(A, `insert into profiles (name, adult_ok, consent_version) values ('A', false, 1)`), /check/)
  await no(as(A, `insert into profiles (id, name, adult_ok, consent_version) values ('${B}','x',true,1)`), /permission/)
  await join(A, 'Asha'); await join(B, 'Bela')
})
test('users see only their own health entries', async () => {
  await as(A, `insert into entries (data) values ('{"periods":["2026-01-01"]}')`)
  assert.equal((await as(B, 'select * from entries')).length, 0)
  assert.equal((await as(B, `update entries set data = '{}' returning rev`)).length, 0)
  assert.equal((await as(O, 'select * from entries')).length, 0)
  assert.equal((await as(B, 'select * from profiles')).length, 1)
  for (const t of ['entries', 'profiles', 'reminders', 'visits', 'push_subs']) await no(as(null, `select * from ${t}`, [], 'anon'), /permission/)
})
test('stale saves from another device are refused', async () => {
  const save = r => as(A, 'update entries set rev = $1::int + 1 where rev = $1::int returning rev', [r])
  assert.equal((await save(1)).length, 1); assert.equal((await save(1)).length, 0)
})
test('time used is capped by the server clock', async () => {
  await as(A, `select visit_ping('${V}', 0)`); await as(A, `select visit_ping('${V}', 99999)`)
  const s = (await db.query('select seconds from visits')).rows[0].seconds
  assert.ok(s <= 4, String(s))
  await as(B, `select visit_ping('${V}', 2)`)
  assert.equal((await db.query('select seconds from visits')).rows[0].seconds, s)
  await no(as(A, 'select * from visits'), /permission/)
})
test('only the owner, through Google, gets the report', async () => {
  for (const u of [A, B, F]) await no(as(u, 'select admin_report()'), /not found/)
  await no(as(null, 'select admin_report()', [], 'anon'), /permission/)
  const r = (await as(O, 'select admin_report() r'))[0].r
  assert.equal(r.members.length, 2)
  assert.ok(!JSON.stringify(r).includes('2026-01-01') && !JSON.stringify(r).includes('@'))
  await no(as(A, 'select * from private.admins'), /permission/)
})
test('reminders: due once, only real push services, sender is server-only', async () => {
  await no(as(A, `insert into reminders (label, at, days, tz) values ('x','09:00','{1}','Nowhere/Bad')`), /time zone/)
  await no(as(A, `select save_push('https://evil.example/x','k','a')`), /check/)
  await no(as(A, `select save_push('https://evil.example/fcm.googleapis.com/','k','a')`), /check/)
  await as(A, `select save_push('https://fcm.googleapis.com/fcm/send/1','k','a')`)
  await as(A, `insert into reminders (label, at, days, tz) values ('Metformin', (now() at time zone 'Asia/Kolkata')::time, '{0,1,2,3,4,5,6}', 'Asia/Kolkata')`)
  await no(as(A, 'select * from claim_due_reminders()'), /permission/)
  assert.equal((await as(null, 'select * from claim_due_reminders()', [], 'service_role')).length, 1)
  assert.equal((await as(null, 'select * from claim_due_reminders()', [], 'service_role')).length, 0)
  assert.equal((await as(B, 'select * from reminders')).length, 0)
})
test('a shared phone stops alerting the previous user', async () => {
  await as(B, `select save_push('https://fcm.googleapis.com/fcm/send/1','k','a')`)
  assert.deepEqual((await db.query('select user_id from push_subs')).rows, [{ user_id: B }])
})
test('dropped after 14 days', async () => {
  await db.exec(`update visits set last_seen_at = now() - interval '15 days'`)
  const m = (await as(O, 'select admin_report() r'))[0].r.members
  assert.equal(m.find(x => x.name === 'Asha').status, 'Dropped user')
  assert.equal(m.find(x => x.name === 'Bela').status, 'Active')
})
test('deleting erases everything but numbered visits', async () => {
  await as(A, 'select delete_account()')
  for (const t of ['entries', 'reminders']) assert.equal((await db.query(`select * from ${t}`)).rows.length, 0)
  assert.equal((await db.query(`select * from auth.users where id = '${A}'`)).rows.length, 0)
  const r = (await as(O, 'select admin_report() r'))[0].r, d = r.members.find(x => x.status === 'Deleted user')
  assert.equal(d.name, null); assert.equal(d.visits, 1)
  assert.ok(!JSON.stringify(r).includes('Asha'))
  assert.equal((await db.query('select * from profiles')).rows.length, 1)
})
