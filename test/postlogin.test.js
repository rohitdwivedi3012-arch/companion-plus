// Phase 1 after login: moods, booking rules, the chat's input checks and its daily limit.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../src/logic.js'
import * as C from '../src/content.js'
import { validMessages, SYSTEM, OFF_TOPIC, DAILY, MAX_TURNS } from '../supabase/functions/_shared/chat.js'
import { database } from './pg.js'
const no = (p, m) => assert.rejects(p, m)

const today = L.today()

test('US1, P5, P6: home offers the four options, then prescriptions and rewards', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const hub = src.match(/const HUB = \[([\s\S]*?)\n\]/)[1]
  assert.deepEqual([...hub.matchAll(/\['(\w+)', '([^']+)'/g)].map(m => m[2]), ['Track your mood', 'Track your cycle', 'Want to discuss something', 'Book an appointment', 'Your prescriptions', 'Rewards'])
})
test('US2: three moods, each with a face and the message from the stories', () => {
  assert.deepEqual(L.MOODS.map(k => C.MOOD[k].label), ['Good', 'Not sure', 'Bad'])
  assert.match(C.MOOD.bad.say, /Let us help improve your mood\. Do you want to continue\?/)
  assert.match(C.MOOD.good.say, /great mood. Let us show you some Amazing deals\./)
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

// ---------- Phase 2: tracking the cycle ----------
const at = new Date(2026, 11, 19) // 19 December 2026
test('P2-3: the last 4 months are this month and the 3 before, across a new year', () => {
  assert.deepEqual(L.lastMonths(4, at), ['2026-09', '2026-10', '2026-11', '2026-12'])
  assert.deepEqual(L.lastMonths(4, new Date(2027, 0, 5)), ['2026-10', '2026-11', '2026-12', '2027-01'])
})
test('P2-3: months logged are counted, and there is no average until all 4 are', () => {
  const s = L.cycleStats(['2026-10-03', '2026-12-01'], 35, at)
  assert.deepEqual(s.logged, [false, true, false, true]); assert.equal(s.ready, false); assert.equal(s.avg, undefined)
})
test('P2-4: the average gap uses the starts in those 4 months', () => {
  const s = L.cycleStats(['2026-06-01', '2026-09-02', '2026-09-30', '2026-10-28', '2026-11-27', '2026-12-19'], 35, at)
  // 2 Sep, 30 Sep, 28 Oct, 27 Nov, 19 Dec: gaps 28, 28, 30, 22
  assert.deepEqual(s.gaps, [28, 28, 30, 22]); assert.equal(s.avg, 27); assert.equal(s.flag, '')
})
test('P2-4: gaps more than 10 days apart, or an unusual average, need an expert', () => {
  assert.equal(L.cycleStats(['2026-09-10', '2026-10-05', '2026-11-14', '2026-12-12'], 35, at).flag, 'irregular') // 25, 40, 28
  assert.equal(L.cycleStats(['2026-09-10', '2026-10-08', '2026-11-12', '2026-12-10'], 35, at).flag, '', '28, 35, 28 differ by only 7')
  assert.equal(L.cycleStats(['2026-09-01', '2026-10-11', '2026-11-19', '2026-12-19'], 35, at).flag, 'long')      // 40, 39, 30 → 36
  assert.equal(L.cycleStats(['2026-09-01', '2026-10-11', '2026-11-19', '2026-12-19'], 45, at).flag, '', 'up to 45 days is usual 1–3 years after a first period')
  assert.equal(L.cycleStats(['2026-09-20', '2026-10-08', '2026-10-27', '2026-11-15', '2026-12-04'], 35, at).flag, 'short') // 18, 19, 19, 19
})
test('P2-4: a period more than 10 days later than usual is flagged', () => {
  assert.equal(L.lateBy(['2026-11-10'], 28, at), 11) // day 39 of a 28-day cycle
  assert.equal(L.lateBy(['2026-11-12'], 28, at), 0)
  assert.equal(L.lateBy([], 28, at), 0)
})
test('P2-4: the expert message, and booking shows the doctors for periods and hormones', () => {
  assert.match(C.CYCLE.expert, /follow up with an expert.*book an appointment/)
  const cycleDocs = C.DOCTORS.filter(d => C.CYCLE_DOCTORS.includes(d.spec)).map(d => d.name)
  assert.deepEqual(cycleDocs, ['Dr Sarin', 'Dr Sohan', 'Dr Himanshi', 'Dr Keerthi', 'Dr Sonam', 'Dr Aparimay'])
})

// ---------- Phase 4: booking ----------
test('P4-1 and P4-4: upcoming soonest first, past latest first, earlier today counts as past', () => {
  const now = new Date(2026, 11, 21, 12, 0), a = (id, d, t) => ({ id, doc: 0, d, t })
  const { soon, past } = L.splitAppts([a('x', '2026-12-28', '10:00'), a('y', '2026-12-21', '11:00'), a('z', '2026-12-21', '16:00'), a('w', '2026-11-02', '10:00')], now)
  assert.deepEqual(soon.map(x => x.id), ['z', 'x']); assert.deepEqual(past.map(x => x.id), ['y', 'w'])
})
test('P4-2: the Google Calendar link has the doctor, clinic, local times, 30 minutes and the time zone', () => {
  const u = new URL(L.gcal({ id: 'CP-ABC123', d: '2026-12-21', t: '17:30' }, { name: 'Dr Sarin', spec: 'Gynaecologist', place: 'Andheri West, Mumbai', fee: 800 }, 'Asia/Kolkata'))
  assert.equal(u.origin + u.pathname, 'https://calendar.google.com/calendar/render')
  const q = Object.fromEntries(u.searchParams)
  assert.equal(q.action, 'TEMPLATE'); assert.equal(q.text, 'Appointment with Dr Sarin (Gynaecologist)')
  assert.equal(q.dates, '20261221T173000/20261221T180000'); assert.equal(q.ctz, 'Asia/Kolkata'); assert.equal(q.location, 'Andheri West, Mumbai')
  assert.match(q.details, /CP-ABC123/)
  const late = new URL(L.gcal({ id: 'x', d: '2026-12-31', t: '23:45' }, { name: 'D', spec: 'S', place: 'P', fee: 1 })).searchParams.get('dates')
  assert.equal(late, '20261231T234500/20270101T001500', 'an end after midnight moves to the next day')
})
test('P4-3: changing ignores the appointment being changed when checking for clashes', () => {
  const doc = { name: 'Dr Sarin', days: [1, 2, 3, 4, 5, 6] }, now = new Date(2026, 11, 19, 9, 0)
  const mine = [{ id: 'CP-1', d: '2026-12-21', t: '10:00' }]
  assert.match(L.slotProblem(doc, '2026-12-21', '10:00', mine, now), /already/)
  assert.equal(L.slotProblem(doc, '2026-12-21', '10:00', mine.filter(a => a.id !== 'CP-1'), now), '')
})

// ---------- Phase 5: rewards ----------
test('P5: the activities that earn coins this month', () => {
  const now = new Date(2026, 11, 19, 10), S = p => ({ periods: p, appts: [] })
  assert.deepEqual(L.rewardKinds(S(['2026-12-02']), now), ['period'])
  assert.deepEqual(L.rewardKinds(S(['2026-09-05', '2026-10-03', '2026-11-01']), now), ['three'])
  assert.deepEqual(L.rewardKinds(S(['2026-10-03', '2026-11-01', '2026-12-02']), now), ['period'], 'September is missing')
  assert.deepEqual(L.rewardKinds(S(['2026-12-25']), now), [], 'a date that hasn’t come yet doesn’t count')
  assert.deepEqual(L.rewardKinds({ periods: [], appts: [{ made: '2026-12-01' }, { made: '2026-11-30' }] }, now), ['appt'])
  assert.deepEqual(L.rewardKinds({ periods: [], appts: [{ made: '2026-11-30' }] }, now), [])
})
test('P5: the database gives 10 coins once a month, checks the activity, and sells gifts for 50', async () => {
  const { db, as } = await database(), A = '00000000-0000-0000-0000-0000000000d1', B = '00000000-0000-0000-0000-0000000000d2'
  await db.exec(`insert into auth.users values ('${A}','a@x.in',now()),('${B}','b@x.in',now())`)
  await db.exec(`insert into profiles (id, name, adult_ok, consent_version) values ('${A}','a',true,2),('${B}','b',true,2)`)
  const ist = new Date(Date.now() + 5.5 * 36e5), mon = k => { const x = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - k, 3)); return x.toISOString().slice(0, 10) }
  const claim = (u, w) => as(u, 'select claim_reward($1) r', [w]).then(r => r[0].r)
  const coins = u => as(u, 'select rewards() r').then(r => r[0].r.coins)
  // Nothing logged: no coins, whatever the page asks.
  await as(A, `insert into entries (data) values ('{"periods":[],"appts":[]}')`)
  assert.equal((await claim(A, 'period')).awarded, false)
  await no(claim(A, 'everything'), /unknown reward/)
  // This month's period: 10 coins, once.
  await as(A, `update entries set data = $1`, [{ periods: [mon(0)], appts: [] }])
  assert.deepEqual(await claim(A, 'period'), { awarded: true, coins: 10 })
  assert.deepEqual(await claim(A, 'period'), { awarded: false, coins: 10 })
  // The 3 months before, and a booking made this month.
  await as(A, `update entries set data = $1`, [{ periods: [mon(3), mon(2), mon(1), mon(0)], appts: [{ id: 'CP-1', doc: 0, d: mon(0), t: '10:00', made: ist.toISOString().slice(0, 10) }] }])
  assert.equal((await claim(A, 'three')).coins, 20); assert.equal((await claim(A, 'appt')).coins, 30)
  assert.deepEqual((await as(A, 'select rewards() r'))[0].r.earned, ['appt', 'period', 'three'])
  // Not enough coins: no gift. Broken entries don't break the check.
  const order = (u, g = 'mug', size = null, pin = '400053') => as(u, 'select redeem($1,$2,$3,$4,$5,$6,$7) r', [g, size, 'Asha', '12B', 'Andheri West', 'Mumbai', pin]).then(r => r[0].r)
  assert.deepEqual(await order(A), { error: 'coins' })
  await as(B, `insert into entries (data) values ('{"periods":"oops","appts":[1,"x",null]}')`)
  assert.equal((await claim(B, 'period')).awarded, false); assert.equal((await claim(B, 'appt')).awarded, false)
  // Coins can't be given by hand: the tables are closed to users.
  await no(as(A, `insert into private.reward_claims values ('${A}','period','2020-01')`), /permission/)
  await no(as(A, `insert into gift_orders (ref, user_id, item, name, flat, locality, district, pin, coins) values ('x','${A}','mug','a','b','c','d','400053',-500)`), /permission/)
  await no(as(A, `update gift_items set stock = 99`), /permission/)
  // With 50 coins: a gift in stock, the right size for clothes, a real PIN code. Then the coins are spent.
  await db.exec(`insert into private.reward_claims values ('${A}','period','2020-01'),('${A}','period','2020-02')`)
  assert.equal(await coins(A), 50)
  assert.deepEqual(await order(A, 'watch'), { error: 'unavailable' })
  assert.deepEqual(await order(A, 'apparel'), { error: 'size' })
  assert.deepEqual(await order(A, 'mug', null, '012345'), { error: 'pin' })
  const r = await order(A, 'apparel', 'M')
  assert.match(r.ref, /^GF-[0-9A-F]{6}$/); assert.equal(r.coins, 0)
  assert.deepEqual(await order(A), { error: 'coins' })
  assert.equal((await db.query(`select stock from gift_items where id = 'apparel'`)).rows[0].stock, 24)
  // Each user sees only her own orders; nobody signed out sees anything.
  assert.equal((await as(A, 'select * from gift_orders')).length, 1)
  assert.equal((await as(B, 'select * from gift_orders')).length, 0)
  await no(as(null, 'select * from gift_orders', [], 'anon'), /permission/)
  await no(as(null, 'select rewards()', [], 'anon'), /permission/)
  // Deleting the account deletes her orders and coins.
  await db.exec(`delete from auth.users where id = '${A}'`)
  assert.equal((await db.query('select count(*)::int n from gift_orders')).rows[0].n, 0)
  assert.equal((await db.query('select count(*)::int n from private.reward_claims')).rows[0].n, 0)
})

// ---------- Phase 6: prescriptions ----------
test('P6: a file is judged by its first bytes, and only JPG, PNG and PDF pass', () => {
  assert.equal(L.fileKind([0xff, 0xd8, 0xff, 0xe0]), 'jpg')
  assert.equal(L.fileKind([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'png')
  assert.equal(L.fileKind([...Buffer.from('%PDF-1.7')]), 'pdf')
  for (const bad of [[...Buffer.from('<svg>')], [...Buffer.from('GIF89a')], [0x4d, 0x5a], [...Buffer.from('%PD')], []]) assert.equal(L.fileKind(bad), '')
  assert.equal(L.fileSize(2048), '2 KB'); assert.equal(L.fileSize(3.5 * 1024 * 1024), '3.5 MB')
})
test('P6: the prescription store never talks to the network', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/files.js', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /fetch|XMLHttpRequest|supabase|sb\.|api\./)
  assert.match(src, /indexedDB/)
})

// ---------- Phase 7: medicines ----------
test('P7: medicines due, late and taken today', () => {
  const now = new Date(2026, 11, 19, 21, 30), d = '2026-12-19'
  const rems = [{ id: 'a', label: 'Metformin', at: '21:00:00', days: [6], active: true }, { id: 'b', label: 'Inositol', at: '22:00', days: [6], active: true }, { id: 'c', label: 'Paused', at: '08:00', days: [6], active: false }]
  let m = L.medsDue(rems, {}, {}, now)
  assert.deepEqual(m.late.map(r => r.id), ['a']); assert.equal(m.any, false); assert.equal(m.due, 2)
  m = L.medsDue(rems, { [d]: ['a'] }, {}, now); assert.deepEqual(m.late, []); assert.equal(m.any, true)
  assert.equal(L.medsDue([], {}, { [d]: [{ n: 'Iron', t: '08:00' }] }, now).any, true)
})
test('P7: the medicine log keeps 60 days of clean entries', () => {
  const t = L.today(), old = '2020-01-01'
  const b = L.clean({ meds: { [t]: [{ n: '  Metformin ', t: '08:30' }, { n: '', t: '09:00' }, { n: 'X', t: '9am' }, null], [old]: [{ n: 'Old', t: '08:00' }], bad: [{ n: 'Y', t: '08:00' }] } })
  assert.deepEqual(b.meds, { [t]: [{ n: 'Metformin', t: '08:30' }] })
})

test('no two animations share a name (a later one would replace the first everywhere)', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
  const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map(m => m[1])
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [])
})
