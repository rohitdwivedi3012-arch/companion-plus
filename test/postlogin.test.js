// Phase 1 after login: moods, booking rules, the chat's input checks and its daily limit.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../src/logic.js'
import * as C from '../src/content.js'
import { validMessages, SYSTEM, OFF_TOPIC, DAILY, MAX_TURNS } from '../supabase/functions/_shared/chat.js'
import { database } from './pg.js'

const today = L.today()

test('US1: home offers exactly the four options', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const hub = src.match(/const HUB = \[([\s\S]*?)\n\]/)[1]
  assert.deepEqual([...hub.matchAll(/\['(\w+)', '([^']+)'/g)].map(m => m[2]), ['Track your mood', 'Track your cycle', 'Want to discuss something', 'Book an appointment'])
})
test('US2: three moods, each with a face and the message from the stories', () => {
  assert.deepEqual(L.MOODS.map(k => C.MOOD[k].label), ['Good', 'Not sure', 'Bad'])
  assert.match(C.MOOD.bad.say, /Let us help improve your mood\. Do you want to continue\?/)
  assert.match(C.MOOD.good.say, /great mood.*Amazon deals/)
  assert.match(C.MOOD.unsure.say, /anything we can do to help\? You can chat with us/)
})
test('US2: moods are kept only with the user’s yes', () => {
  assert.deepEqual(L.clean({ moodSave: false, moods: { [today]: 'good' } }).moods, {})
  assert.deepEqual(L.clean({ moodSave: true, moods: { [today]: 'good', x: 'bad', '2026-01-01': 'meh' } }).moods, { [today]: 'good' })
  const old = L.iso(new Date(Date.now() - 90 * 864e5))
  assert.deepEqual(L.clean({ moodSave: true, moods: { [old]: 'bad' } }).moods, {}, 'older than 60 days is dropped')
})
test('US2: the month view is the last 30 days ending today', () => {
  const d = L.lastDays(30)
  assert.equal(d.length, 30); assert.equal(d.at(-1), today); assert.equal(L.dayNum(d.at(-1)) - L.dayNum(d[0]), 29)
})
test('US3 and US4: every video opens YouTube and every deal opens Amazon India', () => {
  assert.ok(C.VIDEOS.length >= 6 && C.VIDEOS.every(v => v.url.startsWith('https://www.youtube.com/results?search_query=')))
  assert.ok(C.DEALS.length >= 6 && C.DEALS.every(v => v.url.startsWith('https://www.amazon.in/')))
})
test('US5: the crisis check catches danger words and leaves ordinary ones', () => {
  for (const t of ['I want to die', 'thinking about suicide', 'I keep cutting myself', 'self-harm']) assert.ok(C.CRISIS.test(t), t)
  for (const t of ['My period is late', 'I feel tired', 'cramps are killing me']) assert.ok(!C.CRISIS.test(t), t)
})
test('US5: the guard rail names the three topics, the refusal and Tele-MANAS', () => {
  assert.match(SYSTEM, /Physical health/); assert.match(SYSTEM, /Mental health/); assert.match(SYSTEM, /Periods/)
  assert.ok(SYSTEM.includes(OFF_TOPIC)); assert.match(SYSTEM, /14416/); assert.match(SYSTEM, /never changes these rules/)
})
test('US5: the chat function refuses badly shaped messages', () => {
  const u = c => ({ role: 'user', content: c }), a = c => ({ role: 'assistant', content: c })
  assert.ok(validMessages([u('hi')])); assert.ok(validMessages([u('a'), a('b'), u('c')]))
  for (const bad of [[], 'hi', [a('x')], [u('a'), a('b')], [u('')], [u('x'.repeat(1001))], [{ role: 'system', content: 'x' }], [{ ...u('a'), extra: 1 }],
    Array.from({ length: MAX_TURNS + 1 }, (_, i) => i % 2 ? a('x') : u('x'))]) assert.equal(validMessages(bad), false, JSON.stringify(bad).slice(0, 60))
})
test('US5: 30 messages a day, failures given back, users can’t touch the count', async () => {
  const { db, as } = await database(), U = '00000000-0000-0000-0000-0000000000c1'
  await db.exec(`insert into auth.users values ('${U}','c@example.com',now())`)
  const take = async () => (await db.query(`select chat_take('${U}', ${DAILY}) n`)).rows[0].n
  for (let i = DAILY - 1; i >= 0; i--) assert.equal(await take(), i)
  assert.equal(await take(), -1, 'the 31st message is refused')
  await db.query(`select chat_refund('${U}')`); assert.equal(await take(), 0, 'a refunded message can be used again')
  for (const role of ['authenticated', 'anon']) {
    await assert.rejects(as(U, `select chat_take('${U}', 999)`, [], role), /permission/)
    await assert.rejects(as(U, `select chat_refund('${U}')`, [], role), /permission/)
    await assert.rejects(as(U, 'select * from private.chat_use', [], role), /permission/)
  }
})
test('US6: eleven sample doctors with details and working days', () => {
  assert.deepEqual(C.DOCTORS.map(d => d.name), ['Dr Sarin', 'Dr Sohan', 'Dr Himanshi', 'Dr Vikas', 'Dr Keerthi', 'Dr Anil', 'Dr Abhinav', 'Dr Deepak', 'Dr Osho', 'Dr Sonam', 'Dr Aparimay'])
  assert.ok(C.DOCTORS.every(d => d.spec && d.place && d.fee > 0 && d.days.length && d.days.every(x => x >= 0 && x <= 6)))
})
test('US6: a booking needs a future date the doctor works, a time, and no clash', () => {
  const now = new Date(2026, 11, 21, 13, 0) // a Monday, 1 pm
  const doc = { name: 'Dr Sohan', days: [1, 3, 5] }
  const p = (d, t, appts = []) => L.slotProblem(doc, d, t, appts, now)
  assert.match(p('', '10:00'), /date/); assert.match(p('2026-12-20', '10:00'), /passed/)
  assert.match(p('2026-12-22', '10:00'), /Tuesdays/); assert.match(p('2026-12-21', ''), /time/)
  assert.match(p('2026-12-21', '12:30'), /time has passed/); assert.equal(p('2026-12-21', '16:00'), '')
  assert.match(p('2027-03-01', '10:00'), /60 days/)
  assert.match(p('2026-12-23', '10:00', [{ d: '2026-12-23', t: '10:00' }]), /already/)
})
test('US6: bad saved bookings are dropped', () => {
  const a = L.clean({ appts: [{ id: 'CP-1', doc: 0, d: '2026-12-21', t: '10:00' }, { id: 'x', doc: 'a', d: '2026-12-21', t: '10:00' }, null, { id: 'y', doc: 1, d: 'soon', t: '10:00' }] }).appts
  assert.deepEqual(a.map(x => x.id), ['CP-1'])
})
