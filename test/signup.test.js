// Username accounts in the database: questions, answers, lockouts, resets and the admin's controls.
import test from 'node:test'
import assert from 'node:assert/strict'
import { database } from './pg.js'

const { db, as } = await database()
const O = '00000000-0000-0000-0000-00000000000c', G = '00000000-0000-0000-0000-00000000000d'
await db.exec(`insert into private.admins values ('owner@example.com');
insert into auth.users values ('${O}','owner@example.com',now()), ('${G}','g@example.com',now());
insert into auth.identities values ('${O}','google','{"email":"owner@example.com"}'), ('${G}','google','{"email":"g@example.com"}');`)
const no = (p, m) => assert.rejects(p, m)
const anon = (sql, p) => as(null, sql, p, 'anon')
const service = (sql, p) => as(null, sql, p, 'service_role')
const one = async (sql, p, who = anon) => Object.values((await who(sql, p))[0])[0]

// What the account function does: check, let Supabase Auth make the user (bcrypt), then register.
let n = 0
async function signUp(u, pw, mail, answers) {
  const c = await one('select acct_signup_check($1, $2)', [u, mail], service)
  if (c.error) return c
  const id = `00000000-0000-0000-0001-${String(++n).padStart(12, '0')}`
  await db.query(`insert into auth.users (id, email, email_confirmed_at, encrypted_password) values ($1, $2, now(), extensions.crypt($3, extensions.gen_salt('bf')))`, [id, c.email, pw])
  await service('select acct_register($1, $2, $3, $4)', [id, u, mail, answers])
  return { id, email: c.email }
}
const login = (u, pw) => one('select acct_login($1, $2)', [u, pw])
let asha

test('the 5 built-in questions are there for everyone, and 2 answers are asked for', async () => {
  const o = await one('select signup_options()')
  assert.equal(o.required, 2)
  assert.deepEqual(o.questions.map(q => q.text), ['What is your pet name?', 'What is the name of your school?', 'What is the name of your favorite food?', 'What is your birth month?', 'What is the name of your favorite teacher?'])
  await no(anon('select * from security_questions'), /permission/)
})

test('sign-up stores the username, a hashed password and hashed answers', async () => {
  asha = await signUp('Asha2026', 'Sun$hine9', 'Asha@Example.com ', { 1: 'Bruno', 4: ' March ' })
  const p = (await db.query('select name, username, email from profiles where id = $1', [asha.id])).rows[0]
  assert.deepEqual(p, { name: 'Asha2026', username: 'Asha2026', email: 'asha@example.com' })
  const a = (await db.query('select answer_hash from private.answers where user_id = $1', [asha.id])).rows
  assert.equal(a.length, 2); assert.ok(a.every(x => x.answer_hash.startsWith('$2') && !/bruno|march/i.test(x.answer_hash)))
  assert.ok(!asha.email.toLowerCase().includes('asha'), 'the hidden address doesn’t show the username')
  await no(as(asha.id, 'select * from private.answers'), /permission/)
})

test('usernames are unique whatever the capitals, emails are unique, rules are enforced', async () => {
  assert.equal(await one('select username_free($1)', ['asha2026']), false)
  assert.equal(await one('select username_free($1)', ['Meera2026']), true)
  assert.deepEqual(await signUp('ASHA2026', 'Sun$hine9', 'x@example.com', { 1: 'a', 2: 'b' }), { error: 'username_taken' })
  assert.deepEqual(await signUp('Meera2026', 'Sun$hine9', 'asha@example.com', { 1: 'a', 2: 'b' }), { error: 'email_taken' })
  await no(signUp('Meera2026', 'Sun$hine9', 'm@example.com', { 1: 'only one' }), /wrong number/)
  await no(signUp('Meera2026', 'Sun$hine9', 'm@example.com', { 1: 'a', 99: 'b' }), /bad answers/)
  await no(signUp('9876543210ab', 'Sun$hine9', 'p@example.com', { 1: 'a', 2: 'b' }), /check/)
  await no(signUp('short', 'Sun$hine9', 's@example.com', { 1: 'a', 2: 'b' }), /check/)
})

test('a signed-in user can’t give themselves a username or change their name away from it', async () => {
  await no(as(asha.id, `update profiles set name = 'Other' where id = '${asha.id}'`), /name_is_username/)
  await no(as(G, `insert into profiles (name, adult_ok, consent_version, username) values ('Gita', true, 2, 'Gita12345')`), /permission/)
  await as(G, `insert into profiles (name, adult_ok, consent_version) values ('Gita', true, 2)`)
})

test('only Google accounts can make their own profile', async () => {
  const X = '00000000-0000-0000-0000-0000000000ee'
  await db.exec(`insert into auth.users values ('${X}','direct@example.com',now(), extensions.crypt('pw', extensions.gen_salt('bf')))`)
  await no(as(X, `insert into profiles (name, adult_ok, consent_version) values ('Sneaky', true, 2)`), /row-level security/)
})

test('login: case-sensitive, and the address is only handed out for the right password', async () => {
  assert.deepEqual(await login('Asha2026', 'Sun$hine9'), { email: asha.email })
  assert.equal((await login('asha2026', 'Sun$hine9')).error, 'wrong')
  assert.deepEqual(await login('Asha2026', 'wrong'), { error: 'wrong', left: 2 })
  assert.deepEqual(await login('Asha2026', 'Sun$hine9'), { email: asha.email }, 'a right password clears the count')
})

test('login locks after 3 wrong tries for 15 minutes, even with the right password', async () => {
  assert.deepEqual(await login('Asha2026', 'x1'), { error: 'wrong', left: 2 })
  assert.deepEqual(await login('Asha2026', 'x2'), { error: 'wrong', left: 1 })
  assert.deepEqual(await login('Asha2026', 'x3'), { error: 'locked', minutes: 15 })
  assert.deepEqual(await login('Asha2026', 'Sun$hine9'), { error: 'locked', minutes: 15 })
  await db.exec(`update private.attempts set locked_until = now() - interval '1 second'`)
  assert.deepEqual(await login('Asha2026', 'x4'), { error: 'wrong', left: 2 }, 'the count starts again after the lock')
  assert.deepEqual(await login('Asha2026', 'Sun$hine9'), { email: asha.email })
  assert.deepEqual(await login('Nobody123', 'x'), { error: 'wrong', left: 2 }, 'an unknown username looks the same')
  await no(anon('select * from private.attempts'), /permission/)
})

test('forgot username: email, then the saved questions, then the username', async () => {
  const q = await one('select acct_questions($1, $2)', ['email', 'ASHA@example.com'])
  assert.deepEqual(q.questions.map(x => x.id), [1, 4])
  assert.deepEqual(await one('select acct_questions($1, $2)', ['email', 'none@example.com']), { error: 'unknown' })
  assert.deepEqual(await one('select acct_answers($1, $2, $3)', ['email', 'asha@example.com', { 1: 'bruno' }]), { error: 'wrong', left: 2 }, 'every saved question must be answered')
  assert.deepEqual(await one('select acct_answers($1, $2, $3)', ['email', 'asha@example.com', { 1: '  BRUNO ', 4: 'march' }]), { username: 'Asha2026' })
})

test('forgot password: 3 wrong answers lock it, right ones give a one-use token for 10 minutes', async () => {
  const ask = g => one('select acct_answers($1, $2, $3)', ['username', 'Asha2026', g])
  for (const left of [2, 1]) assert.deepEqual(await ask({ 1: 'x', 4: 'y' }), { error: 'wrong', left })
  assert.deepEqual(await ask({ 1: 'x', 4: 'y' }), { error: 'locked', minutes: 15 })
  assert.equal((await one('select acct_questions($1, $2)', ['username', 'Asha2026'])).error, 'locked')
  await db.exec(`delete from private.attempts`)
  const { token } = await ask({ 1: 'Bruno', 4: 'March' })
  assert.match(token, /^[0-9a-f]{48}$/)
  assert.ok(!(await db.query('select token_hash from private.resets')).rows[0].token_hash.includes(token), 'only a hash is stored')
  await no(anon('select acct_take_reset($1, $2)', [token, 'Asha2026']), /permission/)
  assert.equal(await one('select acct_take_reset($1, $2)', [token, 'Meera2026'], service), null, 'the token is for Asha only')
  const t2 = (await ask({ 1: 'Bruno', 4: 'March' })).token
  assert.equal(await one('select acct_take_reset($1, $2)', [t2, 'Asha2026'], service), asha.id)
  assert.equal(await one('select acct_take_reset($1, $2)', [t2, 'Asha2026'], service), null, 'used once only')
  const t3 = (await ask({ 1: 'Bruno', 4: 'March' })).token
  await db.exec(`update private.resets set expires_at = now() - interval '1 second'`)
  assert.equal(await one('select acct_take_reset($1, $2)', [t3, 'Asha2026'], service), null, 'expired')
})

test('admin: add questions, never remove them, set how many; existing users keep theirs', async () => {
  await no(as(asha.id, `select admin_add_question('Who is your hero?')`), /not found/)
  await no(as(asha.id, 'select admin_set_required(3)'), /not found/)
  await as(O, `select admin_add_question('Who is your hero?')`)
  await no(as(O, `select admin_add_question('who is your hero?  ')`), /unique|duplicate/)
  await no(db.exec('delete from security_questions where id = 6'), /can't be changed or removed/)
  await no(db.exec(`update security_questions set text = 'x' where id = 1`), /can't be changed or removed/)
  await no(as(O, 'select admin_set_required(6)'), /between 1 and 5/)
  await no(as(O, 'select admin_set_required(0)'), /between 1 and 5/)
  await as(O, 'select admin_set_required(3)')
  assert.equal((await one('select signup_options()')).required, 3)
  await no(signUp('Meera2026', 'Sun$hine9', 'm@example.com', { 1: 'a', 2: 'b' }), /wrong number/)
  assert.ok((await signUp('Meera2026', 'Sun$hine9', 'm@example.com', { 1: 'a', 2: 'b', 6: 'c' })).id)
  // Asha answered 2 before the change and can still get her username with those 2.
  assert.deepEqual(await one('select acct_answers($1, $2, $3)', ['email', 'asha@example.com', { 1: 'bruno', 4: 'march' }]), { username: 'Asha2026' })
  assert.deepEqual(await login('Asha2026', 'Sun$hine9'), { email: asha.email })
})

test('the report shows usernames, registration dates and whether a password is set, never a hash', async () => {
  const r = (await as(O, 'select admin_report() r'))[0].r
  const a = r.members.find(m => m.username === 'Asha2026'), g = r.members.find(m => m.name === 'Gita')
  assert.equal(a.password_set, true); assert.ok(a.joined); assert.equal(g.password_set, false); assert.equal(g.username, null)
  assert.equal(r.required, 3); assert.equal(r.questions.length, 6); assert.equal(r.questions.filter(q => q.built_in).length, 5)
  assert.ok(!JSON.stringify(r).includes('$2'), 'no password or answer hashes')
})

test('deleting a username account removes its answers', async () => {
  await as(asha.id, 'select delete_account()')
  assert.equal((await db.query('select * from private.answers where user_id = $1', [asha.id])).rows.length, 0)
  assert.equal(await one('select username_free($1)', ['Asha2026']), true)
})
