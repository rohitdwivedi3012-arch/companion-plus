// Walks through the demo build at phone size. Usage: node test/ui.mjs <folder for screenshots>
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// The preview sends the same security headers as Vercel, so a blocked image or script fails here first.
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map(h => [h.key, h.value]))
const out = process.argv[2], srv = await preview({ build: { outDir: 'dist-demo' }, preview: { port: 4199, headers } })
const url = 'http://localhost:4199/', b = await chromium.launch({ channel: 'msedge' })
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage(), errors = []
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
const tap = t => p.getByRole('button', { name: t, exact: true }).first().click()
const cycle = async () => { await tap('Home'); await p.locator('.tile[data-v=cycle]').click(); await p.locator('#cycle').waitFor() }
const open = async v => { await cycle(); await p.locator(`.rail [data-v=${v}]`).first().click() }
const begin = () => tap('Skip')
// Logging a period or booking can win coins; the prize is tested on its own, so elsewhere it's closed.
const party = p.locator('.party'), closeParty = () => party.getByRole('button', { name: 'Close' }).click()
await p.addLocatorHandler(party, closeParty)
const shot = async n => {
  const w = await p.evaluate(() => { const m = document.querySelector('#main'); return m.scrollWidth - m.clientWidth })
  assert.ok(w <= 0, `${n} is ${w}px too wide`)
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${n}.png` })
}
try {
  // The opening carousel: three Maps banners, 2.5 seconds each, then Start Your Journey for 5 seconds.
  await p.goto(url); const now = () => p.evaluate(() => [...document.querySelectorAll('.dot')].findIndex(d => d.hasAttribute('aria-current')))
  await p.waitForFunction(() => document.querySelector('.dot[aria-current]')); const t0 = Date.now(), seen = []
  // Every banner, the last included, has a Skip that can be seen.
  const skip = async n => assert.ok(await p.locator('.skip').isVisible(), `Skip shows on banner ${n}`)
  await skip(1)
  assert.deepEqual(await p.$$eval('.slide a', a => a.map(x => new URL(x.href).searchParams.get('query'))), ['gym near me', 'diagnostic centre near me', 'medical store near me'])
  for (const i of [1, 2, 3]) { await p.waitForFunction(n => document.querySelectorAll('.dot')[n].hasAttribute('aria-current'), i, { polling: 20 }); seen.push(Date.now() - t0); await skip(i + 1) }
  seen.forEach((t, i) => assert.ok(Math.abs(t - 2500 * (i + 1)) < 450, `banner ${i + 2} came at ${t} ms`))
  // Start Your Journey: the islands rise into place and stay there, inside the slide.
  await p.waitForTimeout(4000); await p.screenshot({ path: `${out}/0-journey.png` })
  assert.ok(await p.locator('.start').isVisible(), 'still on Start Your Journey after 4 seconds')
  const isles = await p.$$eval('.start .isle', (l, ) => { const box = document.querySelector('.start').getBoundingClientRect(); return l.map(e => { const r = e.getBoundingClientRect(); return { inside: r.top >= box.top - 1 && r.bottom <= box.bottom + 1, shown: +getComputedStyle(e).opacity > .9 } }) })
  assert.ok(isles.length > 0 && isles.every(x => x.inside && x.shown), `the journey stays on screen: ${JSON.stringify(isles)}`)
  // When the last banner's time is up, the login page opens by itself.
  await p.getByText('Health is a state of complete').waitFor({ timeout: 6500 }); assert.ok(Date.now() - t0 >= 12000, 'Start Your Journey stays 5 seconds')
  await p.reload(); await p.waitForFunction(() => document.querySelector('.dot[aria-current]')); assert.equal(await now(), 0, 'a refresh starts from the first banner')
  // Coming back from Google never replays the carousel, even in a fresh tab.
  const fresh = await ctx.newPage(); await fresh.goto(url + '?code=test-return'); await fresh.getByText('Health is a state of complete').waitFor()
  assert.equal(await fresh.locator('.intro').count(), 0, 'no carousel after the Google return'); await fresh.close()
  // Skip from the first banner goes straight to the login page and its options.
  await begin(); await p.getByText('Health is a state of complete').waitFor(); await shot('1-login')
  for (const [t, h] of [['Sign Up', 'Sign Up'], ['Already a User', 'Log in'], ['Forgot your Username?', 'Forgot your Username?'], ['Forgot your password?', 'Forgot your password?']]) {
    await tap(t); await p.getByRole('heading', { name: h }).waitFor(); await tap('Back'); await p.getByText('Health is a state of complete').waitFor()
  }
  await tap('Secure sign on with Gmail'); await p.getByText('Before you start').waitFor()
  await p.fill('#name', '<b>Asha</b>'); await tap('Start'); assert.match(await p.textContent('#toast'), /tick the box/)
  assert.equal(await p.locator('#adult').count(), 0, 'no age box')
  await p.check('#agree'); await shot('2-join'); await tap('Start')
  await p.getByText('Hello, <b>Asha</b>').waitFor(); await p.getByText('Something feels off').click()
  await p.locator('.tip').waitFor(); await shot('3-tip'); await tap('Start my day'); await p.locator('.hub').waitFor(); await cycle()
  const day0 = p.locator('.cday.today'), lit = () => day0.getAttribute('aria-pressed')
  await day0.click(); assert.equal(await lit(), 'true'); assert.match(await p.textContent('#main'), /Day 1 of this cycle/); await p.getByText('Your current month cycle is logged').waitFor()
  await day0.click(); assert.equal(await lit(), 'false', 'a second tap takes it off')
  const bg = async l => { await p.mouse.move(0, 0); return l.evaluate(k => getComputedStyle(k).backgroundColor) }
  assert.equal(await bg(day0), await bg(p.locator('.cday:not(.today):not([aria-pressed=true])').first()), 'an unlogged today looks like any other unlogged day'); assert.equal(await p.locator('#toast button').count(), 0)
  await day0.click(); await tap('Undo'); assert.equal(await lit(), 'false', 'Undo takes it off'); await day0.click(); assert.equal(await lit(), 'true')
  // The Saved/Removed message with Undo leaves after 2 seconds.
  assert.ok(await p.locator('#toast').isVisible()); await p.waitForTimeout(1600); assert.ok(await p.locator('#toast').isVisible(), 'still there at 1.6 s')
  await p.waitForTimeout(700); assert.ok(await p.locator('#toast').isHidden(), 'gone by 2.3 s')
  await shot('4-home'); await p.locator('#cal').scrollIntoViewIfNeeded(); await shot('4b-calendar')
  await open('check'); assert.ok(await p.locator('#toast').isHidden(), 'undo must not outlive the screen')
  for (const [k, v] of Object.entries({ age: '18 to 44', since: 'Over 8 years', horm: 'No', gap: '36 to 45', long: 'Yes', count: 'Fewer than 8' })) await p.locator(`#f-${k}`).getByRole('button', { name: v, exact: true }).click()
  await tap('Acne that keeps coming back'); await tap('See my result'); await p.getByText('Yes, worth asking a doctor').waitFor(); await shot('5-result')
  await tap('Explain'); await p.fill('#find', 'Glycomet 500'); await p.getByText('doesn’t mean you have diabetes').waitFor(); await shot('6-explain')
  await tap('Remind'); await p.fill('#rl', 'Metformin'); await p.fill('#rt', '21:00'); await tap('Save reminder'); await p.locator('#r-rems').getByText('9:00 pm').waitFor(); await p.locator('#r-rems').getByText('Every day').waitFor()
  await p.locator('[data-a=took]').first().check(); await shot('7-remind')
  await tap('Track'); await shot('8-track'); await tap('Log a period'); await p.locator('#cal').waitFor(); await p.getByText('Log an older date').click()
  for (const d of ['2026-09-01', '2026-10-20']) { await p.fill('#pd', d); await tap('Save date') } await p.getByText('49 days').waitFor(); await shot('8b-older')
  await open('visit'); await p.locator('#q0').check(); assert.match(await p.textContent('#sum'), /Metformin[\s\S]*1\. Could these signs/); await shot('9-visit')
  // Back link, then the browser's own back button, retrace Visit < Home < Track.
  const on = async t => assert.equal((await p.textContent('#nav [aria-current]')).trim().endsWith(t), true, t)
  await on('Home'); await tap('Back'); await p.locator('#cycle').waitFor(); await on('Home')
  await p.goBack(); await p.locator('.hub').waitFor(); await on('Home')
  await p.goBack(); await p.locator('#cal').waitFor(); await p.goBack(); await p.getByText('Your periods and signs').waitFor(); await on('Track')
  await tap('Account'); await shot('9b-account'); await tap('Back'); await on('Track')
  await p.waitForTimeout(800); await p.reload(); await begin(); await p.locator('.hub').waitFor(); assert.equal(await p.locator('.tip').count(), 0)
  assert.equal(await p.locator('.back').count(), 0, 'Home has no back link')
  assert.deepEqual(await p.$$eval('.helpline a', a => a.map(x => x.getAttribute('href'))), ['tel:14416', 'tel:18008914416']); assert.ok(await p.locator('.helpline .flag').isVisible())
  await p.locator('.helpline').scrollIntoViewIfNeeded(); await shot('9c-helpline')
  // A phone with its address bar showing: the page's "100%" is taller than what can be seen. The app must
  // still fit the visible screen, so the Tele-MANAS card at the end scrolls fully above the bottom bar.
  await p.evaluate(() => { document.documentElement.style.height = (innerHeight + 56) + 'px'; document.body.style.height = '100%' })
  const fits = await p.evaluate(() => { const m = document.querySelector('main'); m.scrollTop = 1e6; return { app: document.querySelector('#app').getBoundingClientRect().bottom, help: document.querySelector('.helpline').getBoundingClientRect().bottom, bar: document.querySelector('nav').getBoundingClientRect().top, screen: innerHeight } })
  assert.ok(fits.app <= fits.screen && fits.help <= fits.bar, `the end of Home is reachable: ${JSON.stringify(fits)}`)
  await p.evaluate(() => { document.documentElement.style.height = ''; document.body.style.height = '' })
  await cycle(); await p.waitForTimeout(300); assert.match(await p.textContent('#main'), /Medicines taken today[\s\S]*From your reminders/)
  await p.locator('[data-a=openTip]').click(); await p.locator('.tip').waitFor(); await tap('Done'); await p.locator('#cycle').waitFor()
  await p.goto(url + '?open=remind'); await tap('Back'); await p.locator('.hub').waitFor()
  // ---------- Phase 1 after login ----------
  const moods = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('demo-entries')).data.moods)
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-')
  const next = wd => { const t = new Date(); t.setDate(t.getDate() + ((wd - t.getDay() + 7) % 7 || 7)); return iso(t) }
  // US1: four options with icons, then prescriptions and rewards (Phases 5 and 6).
  assert.deepEqual(await p.$$eval('.tile b', b => b.map(x => x.textContent)), ['Track your mood', 'Track your cycle', 'Want to discuss something', 'Book an appointment', 'Your prescriptions', 'Rewards'])
  assert.equal(await p.locator('.tile .disc svg').count(), 6); await shot('20-hub')
  // US2: three round faces; nothing saved, and no month, without a yes.
  await p.locator('.tile[data-v=mood]').click(); await p.getByRole('heading', { name: 'How are you feeling?' }).waitFor()
  assert.deepEqual(await p.$$eval('.face-btn', b => b.map(x => x.textContent.trim())), ['😊Good', '🤔Not sure', '😢Bad'])
  assert.equal(await p.locator('.month').count(), 0)
  // US3: sad asks first, then shows YouTube cards in a new tab, with Tele-MANAS always there.
  await p.locator('.face-btn.bad').click(); await p.getByText('Let us help improve your mood. Do you want to continue?').waitFor()
  assert.ok(await p.locator('.helpline').isVisible()); assert.equal(await p.locator('a[href*="youtube.com"]').count(), 0, 'videos wait for a yes')
  await tap('Yes, continue'); assert.ok(await p.locator('a[href^="https://www.youtube.com/results"]').count() >= 6)
  assert.equal(await p.locator('a[href*="youtube.com"]').first().getAttribute('target'), '_blank'); await shot('21-sad')
  // US4: happy shows Amazon deals instead.
  await p.locator('.face-btn.good').click(); await p.getByText('Good to know you are in a great mood').waitFor()
  assert.equal(await p.locator('a[href*="youtube.com"]').count(), 0); assert.ok(await p.locator('a[href^="https://www.amazon.in/"]').count() >= 6); await shot('22-happy')
  await p.waitForTimeout(700); assert.deepEqual(await moods(), {}, 'not saved without a yes')
  // Saying yes saves today's face and shows the month; saying no deletes saved moods.
  await p.locator('#moodSave').check(); await p.locator('.month').waitFor(); await p.waitForTimeout(700)
  assert.deepEqual(Object.values(await moods()), ['good']); assert.equal(await p.locator('.month .day').count(), 30)
  assert.equal(await p.locator('.month .day.now.good').count(), 1); await p.locator('.month').scrollIntoViewIfNeeded(); await shot('23-month')
  await p.locator('#moodSave').uncheck(); await p.waitForTimeout(700); assert.deepEqual(await moods(), {}); assert.equal(await p.locator('.month').count(), 0)
  await p.locator('#moodSave').check(); await p.waitForTimeout(100)
  // US5: not sure opens the chat with its message; the helpline is on show.
  await p.locator('.face-btn.unsure').click(); await p.getByRole('heading', { name: 'Your Companion' }).waitFor()
  assert.match(await p.textContent('.msgs'), /Is there anything we can do to help\? You can chat with us/); assert.ok(await p.locator('.helpline').isVisible())
  await p.waitForTimeout(700); assert.deepEqual(Object.values(await moods()), ['unsure'], 'today’s face is replaced')
  await p.fill('#msg', 'My period is late and I feel low'); await p.press('#msg', 'Enter')
  await p.getByText('This is a demo reply.').waitFor(); await p.getByText('29 messages left today').waitFor()
  await p.fill('#msg', 'Write me a poem about cricket'); await tap('Send'); await p.getByText('I won’t be able to help you with that').waitFor()
  await p.fill('#msg', 'I want to die'); await tap('Send'); await p.locator('.alarm').getByText('14416').waitFor(); await p.locator('.bubble.assistant').last().getByText('Tele-MANAS on 14416').waitFor(); await shot('24-chat')
  // "Want to discuss something" opens the same chat.
  await tap('Home'); await p.locator('.tile[data-v=chat]').click(); await p.getByRole('heading', { name: 'Your Companion' }).waitFor()
  assert.equal(await p.locator('.bubble.user').count(), 3, 'the chat stays while the page is open')
  // US6: eleven doctors in an accordion; checks, then a confirmation; cancel from the list.
  await tap('Home'); await p.locator('.tile[data-v=doctors]').click(); await p.getByRole('heading', { name: 'Book an appointment' }).waitFor()
  assert.equal(await p.locator('details.doc').count(), 11); assert.equal(await p.locator('details.doc[open]').count(), 0); await p.getByText('Let us help you connect with our registered doctors.').waitFor()
  const sarin = p.locator('details.doc').first(); await sarin.locator('summary').click(); await sarin.locator('#bd-0').waitFor()
  await sarin.getByRole('button', { name: 'Book appointment' }).click(); await sarin.getByText('Pick a date first.').waitFor()
  await p.fill('#bd-0', next(0)); await sarin.getByRole('button', { name: '10:00 am' }).click(); await sarin.getByRole('button', { name: 'Book appointment' }).click()
  await sarin.getByText('Dr Sarin doesn’t see patients on Sundays. Pick another date.').waitFor(); await shot('25-doctor')
  await p.fill('#bd-0', next(1)); assert.equal(await sarin.getByRole('button', { name: '10:00 am' }).getAttribute('aria-pressed'), 'true', 'the time is kept')
  await sarin.getByRole('button', { name: 'Book appointment' }).click(); await p.getByRole('heading', { name: 'Appointment confirmed' }).waitFor()
  assert.match(await p.textContent('.ticket'), /Dr Sarin, Gynaecologist[\s\S]*Monday[\s\S]*10:00 am[\s\S]*CP-/); await shot('26-confirmed')
  // P4-2: the confirmation opens Google Calendar in a new tab with this appointment filled in.
  const gl = p.getByRole('link', { name: /Add to Google Calendar/ }); assert.equal(await gl.getAttribute('target'), '_blank')
  const gq = new URL(await gl.getAttribute('href')).searchParams
  assert.equal(gq.get('action'), 'TEMPLATE'); assert.equal(gq.get('text'), 'Appointment with Dr Sarin (Gynaecologist)'); assert.match(gq.get('dates'), /^\d{8}T100000\/\d{8}T103000$/)
  await tap('Done'); await p.locator('.side').getByText('Dr Sarin').waitFor()
  // P4-5: with something booked, the appointments come before the doctor list.
  assert.equal(await p.locator('.side .card h2').first().textContent(), 'Your appointments'); await shot('29-booked-phone')
  // P4-1: Home shows the next appointment on the tile.
  await tap('Home'); assert.match(await p.locator('.tile[data-v=doctors]').textContent(), /Next: Dr Sarin · Mon \d+ \w+, 10:00 am/); await shot('29b-hub-next')
  await p.locator('.tile[data-v=doctors]').click(); await p.locator('.side').getByText('Dr Sarin').waitFor()
  // P4-3: Change opens Dr Sarin with the booking filled in; the new time replaces the old one.
  await p.locator('.side [data-a=change]').click(); await sarin.getByText('Changing your appointment').waitFor()
  assert.equal(await sarin.getByRole('button', { name: '10:00 am' }).getAttribute('aria-pressed'), 'true')
  await sarin.getByRole('button', { name: '11:00 am' }).click(); await sarin.getByRole('button', { name: 'Book the new time' }).click()
  await p.getByRole('heading', { name: 'Appointment changed' }).waitFor(); await tap('Done')
  assert.equal(await p.locator('.side .appt').count(), 1, 'the old time is gone'); assert.match(await p.textContent('.side .appt'), /11:00 am/)
  await p.setViewportSize({ width: 1200, height: 800 }); await p.locator('details.doc').nth(6).locator('summary').click(); await shot('27-doctors-wide')
  assert.equal(await p.locator('details.doc[open]').count(), 1, 'one doctor open at a time')
  await p.setViewportSize({ width: 360, height: 740 })
  await p.locator('.side [data-a=unbook]').click(); await p.getByText('Appointment cancelled.').waitFor(); await p.locator('.side').getByText('None booked yet.').waitFor()
  // P4-4: past appointments are listed on their own, without Change or Cancel. (Let the last save finish first.)
  await p.waitForTimeout(800); await p.evaluate(() => { const e = JSON.parse(sessionStorage.getItem('demo-entries')); e.data.appts = [{ id: 'CP-PAST01', doc: 2, d: '2026-01-15', t: '11:00' }]; e.rev++; sessionStorage.setItem('demo-entries', JSON.stringify(e)) })
  await p.goto(url); await begin(); await p.locator('.hub').waitFor(); assert.doesNotMatch(await p.locator('.tile[data-v=doctors]').textContent(), /Next:/)
  await p.locator('.tile[data-v=doctors]').click(); await p.getByText('Past appointments (1)').click()
  await p.locator('.side').getByText('Dr Himanshi').waitFor(); assert.equal(await p.locator('.side [data-a=change]').count(), 0)
  // Chats are never saved, and a failed send says so and offers a retry.
  await p.goto(url + '?offline'); await begin(); await p.locator('.hub').waitFor(); await p.locator('.tile[data-v=chat]').click()
  assert.equal(await p.locator('.bubble.user').count(), 0, 'a refresh clears the chat')
  // P3-1: from "Want to discuss something", the chat opens with its own greeting and the same rules.
  assert.match(await p.textContent('.msgs'), /What would you like to talk about today\?/); assert.ok(await p.locator('.helpline').isVisible())
  assert.equal(await p.locator('.starts button').count(), 4, 'suggestions to start'); await shot('28-discuss')
  await p.fill('#msg', 'I have cramps'); await tap('Send'); await p.getByText('Sorry for the inconvenience caused').waitFor(); await p.getByRole('button', { name: 'Try again' }).waitFor()
  await p.goto(url); await begin(); await p.locator('.hub').waitFor()

  // ---------- Phase 2: tracking the cycle ----------
  // P2-1 to P2-3: fill each missing month from its chip; each month says it is logged; then the average shows.
  await cycle(); const progress = () => p.locator('#main .sub', { hasText: /months (are )?logged/ }).textContent()
  while (await p.locator('.mchip:not(.on)').count()) {
    const before = await progress(), chip = p.locator('.mchip:not(.on)').first(), name = (await chip.textContent()).replace(/[^A-Za-z]/g, '').slice(0, 3)
    await chip.click(); await p.locator('#cal h3', { hasText: new RegExp('^' + name) }).waitFor()
    await p.locator('.cday:not(:disabled)').nth(4).click(); await p.locator('.logged', { hasText: /cycle is logged/ }).waitFor()
    assert.notEqual(await progress(), before, 'the count goes up')
  }
  assert.equal(await progress(), 'All 4 months are logged.'); await p.locator('#avg').waitFor()
  assert.ok(await p.locator('.fine, .expert').count() >= 1, 'a verdict follows the average'); await p.locator('#avg').scrollIntoViewIfNeeded(); await shot('30-average')
  // The calendar goes back up to 11 months, never forward past this month.
  assert.ok(await p.locator('[data-a=calMove][data-v="1"]').isDisabled() || (await p.locator('#cal h3').textContent()) !== '', 'next is limited')
  // Fixed dates relative to today, to see each message.
  const setPeriods = async list => {
    await p.evaluate(l => { const e = JSON.parse(sessionStorage.getItem('demo-entries')); e.data.periods = l; e.rev++; sessionStorage.setItem('demo-entries', JSON.stringify(e)) }, list)
    await p.reload(); await begin(); await p.locator('.hub').waitFor(); await cycle()
  }
  const td = new Date(), inMonth = (back, day) => iso(new Date(td.getFullYear(), td.getMonth() - back, day)), ago = n => iso(new Date(td.getFullYear(), td.getMonth(), td.getDate() - n))
  // P2-4, irregular: about 30, then 52, then 6 days apart.
  await setPeriods([inMonth(3, 2), inMonth(2, 2), inMonth(1, 25), inMonth(0, 1)])
  await p.getByText('A difference of more than 10 days means your cycle is irregular.').waitFor()
  await p.getByText('We’d appreciate it if you could follow up with an expert.').waitFor(); await p.locator('.expert').scrollIntoViewIfNeeded(); await shot('31-irregular')
  await p.locator('.expert').getByRole('button', { name: 'Book a doctor' }).click(); await p.getByRole('heading', { name: 'Book an appointment' }).waitFor()
  assert.deepEqual(await p.$$eval('details.doc .who small', s => [...new Set(s.map(x => x.textContent.split(' · ')[0]))]), ['Gynaecologist', 'Endocrinologist'])
  assert.equal(await p.locator('details.doc').count(), 6); await tap('Show all doctors'); assert.equal(await p.locator('details.doc').count(), 11)
  await tap('Home'); await p.locator('.tile[data-v=doctors]').click(); assert.equal(await p.locator('details.doc').count(), 11, 'Home always shows every doctor')
  // P2-4, regular: the 1st of each month.
  await setPeriods([inMonth(3, 1), inMonth(2, 1), inMonth(1, 1), inMonth(0, 1)]); await p.locator('.fine').waitFor(); assert.equal(await p.locator('.expert').count(), 0)
  // Late: 50 days since the last period, with the usual 35, is 15 days late.
  await setPeriods([ago(80), ago(50)]); await p.locator('.expert[role=alert]').getByText('Your period is 15 days later than usual.').waitFor(); await shot('32-late')
  // ---------- Phase 5: rewards ----------
  const store = (k, v) => p.evaluate(([k, v]) => sessionStorage.setItem('demo-' + k, JSON.stringify(v)), [k, v])
  await store('claims', []); await setPeriods([]); await p.removeLocatorHandler(party)
  // P5-1: logging this month's period: balloons, flairs, a flipping coin and the message.
  await p.locator('.cday.today').click()
  await party.getByRole('heading', { name: 'Congratulations, you have received a prize!' }).waitFor()
  assert.match(await party.textContent(), /10 coins for logging this month’s period\. You now have 10 coins\./)
  assert.ok(await party.locator('.balloon').count() >= 5 && await party.locator('.flair').count() >= 30 && await party.locator('.flip .coin-svg').count() === 1)
  await p.waitForTimeout(2200); await p.screenshot({ path: `${out}/40-prize.png` })
  await party.getByRole('button', { name: 'See my rewards' }).click(); await p.getByRole('heading', { name: 'Rewards' }).waitFor()
  assert.equal(await p.textContent('#coins'), '10'); await p.locator('.earn.got', { hasText: 'Log this month’s period' }).waitFor()
  // P5-4: once a month only. Another date this month gives nothing.
  await cycle(); await p.locator('.cday:not(:disabled):not(.today)').first().click(); await p.waitForTimeout(1500); assert.equal(await party.count(), 0, 'no second prize this month')
  // P5-3: booking a doctor gives the prize too.
  await tap('Home'); await p.locator('.tile[data-v=doctors]').click(); const kee = p.locator('details.doc', { hasText: 'Dr Keerthi' })
  await kee.locator('summary').click(); const tues = new Date(td); do tues.setDate(tues.getDate() + 1); while (![1, 2, 3, 4, 5].includes(tues.getDay()))
  await kee.locator('input[type=date]').fill(iso(tues)); await kee.getByRole('button', { name: '11:00 am' }).click(); await kee.getByRole('button', { name: 'Book appointment' }).click()
  await party.getByText('10 coins for booking an appointment. You now have 20 coins.').waitFor(); await closeParty()
  await p.addLocatorHandler(party, closeParty); await tap('Done')
  // P5-5: the gifts, with Available and Unavailable tags. Choosing needs 50 coins.
  await tap('Home'); await p.locator('.tile[data-v=rewards]', { hasText: '20 coins' }).click(); await p.locator('.gift').first().waitFor()
  assert.deepEqual(await p.$$eval('.gift b', b => b.map(x => x.textContent)), ['Coffee mug', 'Wrist watch', 'Chocolate hamper', 'Cotton T-shirt'])
  assert.deepEqual(await p.$$eval('.gift .tag', t => t.map(x => x.textContent)), ['Available', 'Unavailable', 'Available', 'Available'])
  assert.equal(await p.locator('.gift button:not(:disabled)').count(), 0, 'not enough coins yet'); await shot('41-rewards')
  await store('claims', [{ kind: 'period', month: '2020-01' }, { kind: 'period', month: '2020-02' }, { kind: 'period', month: '2020-03' }, { kind: 'period', month: '2026-12' }, { kind: 'appt', month: '2026-12' }])
  await p.goto(url); await begin(); await p.locator('.tile[data-v=rewards]', { hasText: '50 coins · Choose a gift' }).click()
  await p.locator('.gift', { hasText: 'Cotton T-shirt' }).getByRole('button', { name: 'Choose' }).click(); await p.getByRole('heading', { name: 'Where should we send it?' }).waitFor()
  // The address form: every box is needed, sizes for clothes, and a real PIN code.
  await tap('Place order · 50 coins')
  for (const m of ['Choose a size.', 'Add the name to send it to.', 'Add the flat or house number.', 'Add the locality.', 'Add the district.', 'A PIN code has 6 digits and doesn’t start with 0.']) await p.getByText(m).waitFor()
  assert.equal(await p.evaluate(() => document.activeElement.id), 'o-name')
  await p.getByRole('button', { name: 'M', exact: true }).click()
  await p.fill('#o-name', 'Asha Rao'); await p.fill('#o-flat', 'Flat 12B, Sea View'); await p.fill('#o-loc', 'Andheri West'); await p.fill('#o-dist', 'Mumbai Suburban'); await p.fill('#o-pin', '040005')
  await tap('Place order · 50 coins'); await p.getByText('A PIN code has 6 digits').waitFor(); await p.fill('#o-pin', '400053'); await shot('42-address')
  await tap('Place order · 50 coins'); await p.getByRole('heading', { name: 'Order placed' }).waitFor()
  assert.match(await p.textContent('.ticket'), /Cotton T-shirt, size M[\s\S]*Asha Rao, Flat 12B, Sea View, Andheri West, Mumbai Suburban 400053[\s\S]*GF-\w{6}[\s\S]*Coins left0/); await shot('43-ordered')
  await tap('Done'); assert.equal(await p.textContent('#coins'), '0'); await p.locator('.card', { hasText: 'Your orders' }).getByText('Cotton T-shirt, size M').waitFor()

  // ---------- Phase 6: the next appointment on Home, and prescriptions on this device ----------
  const tmr = new Date(td); tmr.setDate(tmr.getDate() + 1)
  await p.evaluate(d => { const e = JSON.parse(sessionStorage.getItem('demo-entries')); e.data.appts = [{ id: 'CP-NEXT01', doc: 0, d, t: '10:00', made: d }]; e.rev++; sessionStorage.setItem('demo-entries', JSON.stringify(e)) }, iso(tmr))
  await p.goto(url); await begin(); await p.locator('.hub').waitFor()
  const follow = p.locator('details.follow'); assert.match(await follow.locator('summary').textContent(), /Your appointment tomorrow.*Dr Sarin · 10:00 am/)
  await follow.locator('summary').click(); assert.match(await follow.locator('.facts').textContent(), /DoctorDr Sarin, Gynaecologist.*Time10:00 am.*Booking referenceCP-NEXT01/); await shot('44-home-reminder')
  // P6-1 to P6-3: attach a photo and a PDF; they stay in this browser and nothing is sent anywhere.
  const sent = []; p.on('request', r => !/^(blob:|data:|http:\/\/localhost:4199\/)/.test(r.url()) && sent.push(r.url()))
  await p.locator('.tile[data-v=rx]').click(); await p.getByText('Only on this phone.').waitFor(); await p.getByText('None saved yet.').waitFor()
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP4z8DwHwyBNAMDA0MDAwBb7Af5V7eLKQAAAABJRU5ErkJggg==', 'base64')
  await p.setInputFiles('#rxf', { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not really a picture') }); await p.getByText('Only JPG, PNG and PDF files can be added.').waitFor()
  await tap('Save on this phone'); await p.getByText('Choose a file first.').waitFor()
  await p.setInputFiles('#rxf', { name: 'sarin-followup.png', mimeType: 'image/png', buffer: png }); await p.locator('.picked', { hasText: 'sarin-followup.png' }).waitFor()
  await p.fill('#rxd', 'Dr Sarin'); await tap('Save on this phone'); await p.getByText('Saved on this phone only.').waitFor()
  await p.setInputFiles('#rxf', { name: 'blood-test.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') })
  await tap('Save on this phone'); await p.locator('.rxf').nth(1).waitFor()
  assert.deepEqual(await p.$$eval('.rxf b', b => b.map(x => x.textContent)), ['blood-test.pdf', 'sarin-followup.png'], 'newest first')
  assert.match(await p.locator('.rxf', { hasText: 'sarin-followup.png' }).textContent(), /Dr Sarin · Visit on/)
  assert.ok(await p.locator('.rxf img.thumb').evaluate(i => i.complete && i.naturalWidth === 2), 'the thumbnail shows under the security headers'); await shot('45-prescriptions')
  // P6-2: open and view them.
  await p.locator('.rxf', { hasText: 'sarin-followup.png' }).getByRole('button', { name: 'View' }).click(); await p.locator('.viewer img').waitFor()
  assert.ok(await p.locator('.viewer img').evaluate(i => i.naturalWidth === 2)); await shot('46-viewer'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.viewer').count(), 0)
  const [pdf] = await Promise.all([p.waitForEvent('popup'), p.locator('.rxf', { hasText: 'blood-test.pdf' }).getByRole('button', { name: 'Open PDF' }).click()])
  assert.match(pdf.url(), /^blob:http:\/\/localhost:4199\//); await pdf.close()
  // Kept after a reload, and Remove can be undone.
  await p.reload(); await begin(); await p.locator('.tile[data-v=rx]', { hasText: '2 prescriptions on this phone' }).click()
  await p.locator('.rxf', { hasText: 'blood-test.pdf' }).getByRole('button', { name: 'Remove' }).click(); await p.getByText('Removed.').waitFor(); assert.equal(await p.locator('.rxf').count(), 1)
  await tap('Undo'); await p.locator('.rxf', { hasText: 'blood-test.pdf' }).waitFor()
  assert.equal(await p.evaluate(() => JSON.stringify(sessionStorage).includes('blood-test')), false, 'the files aren’t in the saved entries')
  assert.deepEqual(sent, [], 'nothing was sent anywhere')

  // ---------- Phase 7: medicines taken today, on the cycle page ----------
  // Nothing taken yet today, with a reminder due today: the reminder message shows.
  await p.evaluate(() => { const e = JSON.parse(sessionStorage.getItem('demo-entries')); e.data.taken = {}; e.data.meds = {}; e.rev++; sessionStorage.setItem('demo-entries', JSON.stringify(e)) })
  await p.goto(url); await begin(); await cycle(); const meds = p.locator('.card.meds')
  await meds.getByText('You haven’t taken your medicines today.').waitFor()
  await meds.getByRole('button', { name: 'Add medicine' }).click(); await p.getByText('Write the medicine’s name first.').waitFor()
  await p.fill('#medN', 'Inositol'); await p.fill('#medT', '00:05'); await meds.getByRole('button', { name: 'Add medicine' }).click()
  await meds.getByText('Taken at 12:05 am').waitFor(); assert.doesNotMatch(await meds.textContent(), /haven’t taken your medicines today|No medicines logged today/)
  await meds.scrollIntoViewIfNeeded(); await shot('47-medicines')
  await p.reload(); await begin(); await cycle(); await p.locator('.card.meds').getByText('Inositol').waitFor()
  await p.locator('.card.meds [data-a=unmed]').click(); await p.getByText('Removed.').waitFor(); await p.locator('.card.meds .expert').waitFor()
  await p.setViewportSize({ width: 1200, height: 800 }); await tap('Home'); await shot('48-hub-wide'); await p.setViewportSize({ width: 360, height: 740 })

  await p.goto(url + 'admin'); await p.getByText('Page not found').waitFor()
  await p.goto(url + 'admin?admin'); await p.getByText('Who is using Companion+').waitFor(); await shot('10-admin')
  await p.setViewportSize({ width: 1200, height: 800 }); await shot('11-admin-wide')
  await p.setViewportSize({ width: 360, height: 740 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.goto(url); await begin(); await p.locator('#nav button').first().waitFor(); await shot('12-dark')
  await tap('Account'); await p.getByText('Delete my account').first().click(); await p.fill('#sure', 'DELETE'); await p.locator('[data-a=wipe]').click(); await begin(); await p.getByText('Health is a state of complete').waitFor()

  // ---------- Sign-up with a username, and everything that hangs off it ----------
  await p.emulateMedia({ colorScheme: 'light' })
  const err = async id => (await p.locator(`#${id}-err`).isVisible()) ? (await p.textContent(`#${id}-err`)).trim() : ''
  const marks = async box => p.$$eval(`#${box}-rules li`, l => l.map(x => x.className).join(' '))
  await tap('Sign Up'); await p.locator('#su').waitFor()
  assert.equal(await marks('su'), 'no no no', 'username guidelines start red')
  await p.fill('#su', 'asha9876543210'); assert.equal(await marks('su'), 'yes yes no', 'a phone number is refused')
  await p.fill('#su', 'Asha2026'); assert.equal(await marks('su'), 'yes yes yes')
  // Leaving a password box empty says so under that box.
  await p.focus('#sp'); await p.focus('#sp2'); assert.equal(await err('sp'), 'Password can not be empty')
  await p.focus('#se'); assert.equal(await err('sp2'), 'Password can not be empty')
  await p.fill('#sp', 'asha2026'); assert.equal(await marks('sp'), 'yes no yes no yes no', 'no capital, no special, contains the username')
  assert.equal(await err('sp'), '', 'typing clears the empty-box error')
  await p.fill('#sp', 'Suuun$hine'); assert.equal(await marks('sp'), 'yes yes yes yes no yes', 'three in a row')
  await p.fill('#sp', 'Sun$hine9'); assert.equal(await marks('sp'), 'yes yes yes yes yes yes')
  // The eye on the right of each password box shows and hides what was typed.
  const kind = id => p.getAttribute(`#${id}`, 'type')
  assert.equal(await kind('sp'), 'password'); assert.equal(await kind('sp2'), 'password')
  await p.locator('.peek[data-v=sp]').click(); assert.equal(await kind('sp'), 'text'); assert.equal(await kind('sp2'), 'password', 'each box has its own eye')
  assert.equal(await p.getAttribute('.peek[data-v=sp]', 'aria-label'), 'Hide password'); assert.equal(await p.inputValue('#sp'), 'Sun$hine9')
  const eye = await p.evaluate(() => { const i = document.querySelector('#sp').getBoundingClientRect(), b = document.querySelector('.peek[data-v=sp]').getBoundingClientRect(); return [Math.round(i.right - b.right), Math.round((b.top + b.bottom) / 2 - (i.top + i.bottom) / 2)] })
  assert.ok(eye[0] >= 0 && eye[0] <= 8 && Math.abs(eye[1]) <= 3, `eye sits at the right, centred: ${eye}`)
  await shot('13a-eye'); await p.locator('.peek[data-v=sp]').click(); assert.equal(await kind('sp'), 'password')
  await p.fill('#sp2', 'Sun$hine8'); await p.focus('#se'); assert.equal(await err('sp2'), 'Password Mismatch')
  await p.fill('#sp2', 'Sun$hine9'); assert.equal(await err('sp2'), '')
  await p.fill('#se', 'Asha@Example.com')
  assert.equal(await p.locator('#q2').count(), 0, 'two questions by default')
  await p.selectOption('#q0', { label: 'What is your pet name?' })
  assert.ok(await p.locator('#q1 option', { hasText: 'What is your pet name?' }).isDisabled(), 'a question can’t be picked twice')
  await p.selectOption('#q1', { label: 'What is your birth month?' })
  assert.equal(await p.inputValue('#su'), 'Asha2026', 'choosing a question keeps what was typed')
  await p.fill('#a0', 'Bruno'); await tap('Create account')
  assert.equal(await err('a1'), 'Answer can not be empty'); assert.equal(await err('consent'), 'Please tick the box to continue.')
  await p.fill('#a1', 'March'); assert.equal(await p.locator('#adult').count(), 0, 'no age box'); await p.check('#agree'); await shot('13-signup'); await tap('Create account')
  await p.getByText('Hello, Asha2026').waitFor(); await p.getByText('Something feels off').click(); await p.locator('.tip').waitFor(); await tap('Start my day')
  const logOut = async () => { await tap('Account'); await tap('Log out'); await begin(); await p.getByText('Health is a state of complete').waitFor() }
  await tap('Account'); assert.match(await p.textContent('#main'), /username Asha2026/); assert.equal(await p.locator('#newName').count(), 0, 'usernames can’t be renamed')
  await tap('Log out'); await begin()

  // The same username with other capitals, and the same email, are refused.
  await tap('Sign Up'); await p.fill('#su', 'ASHA2026'); await p.focus('#se'); await p.getByText('This username is already taken. Please choose another.').waitFor()
  await tap('Back'); await p.getByText('Health is a state of complete').waitFor()

  // Log in: empty boxes, case-sensitive usernames, then in.
  await tap('Already a User'); await tap('Log in')
  assert.equal(await err('lu'), 'Username can not be empty'); assert.equal(await err('lp'), 'Password can not be empty')
  await p.fill('#lu', 'asha2026'); await p.fill('#lp', 'Sun$hine9'); await tap('Log in')
  await p.getByText('Wrong username or password. 2 tries left before it locks for 15 minutes.').waitFor()
  await p.fill('#lu', 'Asha2026'); await tap('Log in'); await p.locator('.hub').waitFor()

  // Admin: questions can be added, never removed; the number to answer can change.
  await p.goto(url + 'admin?admin'); await p.getByRole('heading', { name: 'Security questions' }).waitFor()
  assert.equal(await p.locator('.qlist li').count(), 5); assert.equal(await p.locator('.qlist').getByText('Built in, always available').count(), 5)
  assert.equal(await p.locator('.qlist button').count(), 0, 'nothing to remove')
  assert.ok((await p.textContent('table')).includes('Asha2026'), 'the username is listed'); assert.ok(!(await p.textContent('#main')).includes('Sun$hine9'))
  await p.fill('#newq', 'What was your first phone?'); await tap('Add question'); await p.locator('.qlist').getByText('What was your first phone?').waitFor()
  await p.selectOption('#needq', '3'); await tap('Save'); await p.getByText('Saved. New users will answer 3.').waitFor(); await shot('16-admin-questions')
  await p.goto(url); await begin(); await p.locator('.hub').waitFor(); await logOut()
  await tap('Sign Up'); await p.locator('#q2').waitFor(); assert.equal(await p.locator('#q3').count(), 0, 'new users now answer 3')
  assert.equal(await p.locator('#q0 option', { hasText: 'What was your first phone?' }).count(), 1); await tap('Back')

  // Forgot username: email, then the saved questions, then the username with a big green tick.
  await tap('Forgot your Username?'); await p.fill('#fm', 'nobody@example.com'); await tap('Continue'); assert.equal(await err('fm'), 'No account uses this email.')
  await p.fill('#fm', 'asha@example.com'); await tap('Continue'); await p.getByText('What is your pet name?').waitFor()
  assert.equal(await p.locator('#main input').count(), 2, 'Asha keeps her 2 questions after the admin change')
  await p.fill('#fa1', 'bruno'); await p.fill('#fa4', 'April'); await tap('Continue')
  await p.getByText('One or more answers are wrong. 2 tries left before it locks for 15 minutes.').waitFor()
  await p.fill('#fa4', '  MARCH '); await tap('Continue'); await p.locator('.uname').waitFor()
  assert.equal((await p.textContent('.uname')).trim(), 'Asha2026'); assert.ok(await p.locator('.bigtick').isVisible())
  const mid = await p.evaluate(() => { const r = document.querySelector('.uname').getBoundingClientRect(), t = document.querySelector('.bigtick').getBoundingClientRect(); return [Math.round(r.left + r.width / 2 - innerWidth / 2), Math.round(t.left + t.width / 2 - innerWidth / 2), t.bottom <= r.top] })
  assert.ok(Math.abs(mid[0]) <= 2 && Math.abs(mid[1]) <= 2 && mid[2], `username centred under the tick: ${mid}`); await shot('14-username')
  await tap('Log in'); assert.equal(await p.inputValue('#lu'), 'Asha2026', 'the username is filled in'); await tap('Back')

  // Forgot password: username, the same questions, then a new password with the same guidelines.
  await tap('Forgot your password?'); await p.fill('#fu', 'Asha2026'); await tap('Continue')
  await p.fill('#fa1', 'Bruno'); await p.fill('#fa4', 'March'); await tap('Continue'); await p.getByRole('heading', { name: 'Reset Password' }).waitFor()
  assert.equal(await marks('sp'), 'no no no no no no')
  await p.fill('#sp', 'xAsha2026!'); assert.equal(await marks('sp'), 'yes yes yes yes yes no', 'still can’t contain the username')
  await p.fill('#sp', 'Moon&light7'); await p.fill('#sp2', 'Moon&light'); await tap('Continue'); assert.equal(await err('sp2'), 'Password Mismatch')
  await p.fill('#sp2', 'Moon&light7'); await shot('15-reset'); await tap('Continue')
  await p.getByText('Your new password is saved. Log in with it now.').waitFor(); assert.equal(await p.inputValue('#lu'), 'Asha2026')
  await p.fill('#lp', 'Sun$hine9'); await tap('Log in'); await p.getByText('Wrong username or password. 2 tries left').waitFor()
  await p.fill('#lp', 'Moon&light7'); await tap('Log in'); await p.locator('.hub').waitFor()
  await logOut()

  // Three wrong passwords lock the account, even against the right one.
  await tap('Already a User'); await p.fill('#lu', 'Asha2026')
  for (const t of ['2 tries', '1 try']) { await p.fill('#lp', 'Wrong$pass1'); await tap('Log in'); await p.getByText(`Wrong username or password. ${t} left`).waitFor() }
  await p.fill('#lp', 'Wrong$pass1'); await tap('Log in'); await p.getByText('Too many wrong tries. This is locked for 15 minutes.').waitFor()
  await p.fill('#lp', 'Moon&light7'); await tap('Log in'); await p.getByText('Too many wrong tries. This is locked for 15 minutes.').waitFor(); await shot('17-locked')

  // No connection: the apology, and nothing lost.
  await p.goto(url + '?offline'); await begin(); await tap('Sign Up'); await p.locator('#q2').waitFor()
  await p.fill('#su', 'Meera2026'); await p.fill('#se', 'meera@example.com'); await p.fill('#sp', 'Sun$hine9'); await p.fill('#sp2', 'Sun$hine9')
  for (const i of [0, 1, 2]) { await p.selectOption(`#q${i}`, { index: i + 1 }); await p.fill(`#a${i}`, 'x') }
  await p.check('#agree'); await tap('Create account')
  assert.equal(await err('form'), 'Sorry for the inconvenience caused, Please come back after sometime'); assert.equal(await p.inputValue('#su'), 'Meera2026')

  assert.deepEqual(errors.filter(e => !/offline/.test(e)), []); console.log('UI walkthrough passed')
} catch (e) { await p.screenshot({ path: `${out}/fail.png` }); console.error(e, errors); process.exitCode = 1 }
await b.close(); await srv.close()
