// Walks through the demo build at phone size. Usage: node test/ui.mjs <folder for screenshots>
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const out = process.argv[2], srv = await preview({ build: { outDir: 'dist-demo' }, preview: { port: 4199 } })
const url = 'http://localhost:4199/', b = await chromium.launch({ channel: 'msedge' })
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage(), errors = []
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
const tap = t => p.getByRole('button', { name: t, exact: true }).first().click()
const open = async v => { await tap('Home'); await p.locator(`.rail [data-v=${v}]`).first().click() }
const begin = async () => { await tap('Skip'); await tap('Let’s begin') }
const shot = async n => {
  const w = await p.evaluate(() => { const m = document.querySelector('#main'); return m.scrollWidth - m.clientWidth })
  assert.ok(w <= 0, `${n} is ${w}px too wide`)
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${n}.png` })
}
try {
  // The opening carousel: three Maps banners, 3 seconds each, then it stays on the last.
  await p.goto(url); const now = () => p.evaluate(() => [...document.querySelectorAll('.dot')].findIndex(d => d.hasAttribute('aria-current')))
  await p.waitForFunction(() => document.querySelector('.dot[aria-current]')); const t0 = Date.now(), seen = []
  for (const i of [1, 2, 3]) { await p.waitForFunction(n => document.querySelectorAll('.dot')[n].hasAttribute('aria-current'), i, { polling: 20 }); seen.push(Date.now() - t0) }
  seen.forEach((t, i) => assert.ok(Math.abs(t - 3000 * (i + 1)) < 450, `banner ${i + 2} came at ${t} ms`)); await p.waitForTimeout(3600); assert.equal(await now(), 3, 'stays on the last banner')
  assert.deepEqual(await p.$$eval('.slide a', a => a.map(x => new URL(x.href).searchParams.get('query'))), ['gym near me', 'diagnostic centre near me', 'medical store near me'])
  await p.reload(); await p.waitForFunction(() => document.querySelector('.dot[aria-current]')); assert.equal(await now(), 0, 'a refresh starts from the first banner')
  await begin(); await p.getByText('Health is a state of complete').waitFor(); await shot('1-login')
  await tap('Continue with Google'); await p.getByText('Before you start').waitFor()
  await p.fill('#name', '<b>Asha</b>'); await tap('Start'); assert.match(await p.textContent('#toast'), /18/)
  await p.check('#adult'); await p.check('#agree'); await shot('2-join'); await tap('Start')
  await p.getByText('Hello, <b>Asha</b>').waitFor(); await p.getByText('Something feels off').click()
  await p.locator('.tip').waitFor(); await shot('3-tip'); await tap('Start my day')
  const day0 = p.locator('.key').first(), lit = () => day0.getAttribute('aria-pressed')
  await day0.click(); assert.equal(await lit(), 'true'); assert.match(await p.textContent('#main'), /Day 1 of this cycle/)
  await day0.click(); assert.equal(await lit(), 'false', 'a second tap takes it off')
  const bg = i => p.locator('.key').nth(i).evaluate(k => getComputedStyle(k).backgroundColor)
  assert.equal(await bg(0), await bg(1), 'an unlogged today looks like any other unlogged day'); assert.equal(await p.locator('#toast button').count(), 0)
  await day0.click(); await tap('Undo'); assert.equal(await lit(), 'false', 'Undo takes it off'); await day0.click(); assert.equal(await lit(), 'true')
  assert.equal(await p.locator('.key').count(), 15); await shot('4-home'); await p.locator('#r-days').scrollIntoViewIfNeeded(); await shot('4b-days')
  await open('check'); assert.ok(await p.locator('#toast').isHidden(), 'undo must not outlive the screen')
  for (const [k, v] of Object.entries({ age: '18 to 44', since: 'Over 8 years', horm: 'No', gap: '36 to 45', long: 'Yes', count: 'Fewer than 8' })) await p.locator(`#f-${k}`).getByRole('button', { name: v, exact: true }).click()
  await tap('Acne that keeps coming back'); await tap('See my result'); await p.getByText('Yes, worth asking a doctor').waitFor(); await shot('5-result')
  await tap('Explain'); await p.fill('#find', 'Glycomet 500'); await p.getByText('doesn’t mean you have diabetes').waitFor(); await shot('6-explain')
  await tap('Remind'); await p.fill('#rl', 'Metformin'); await p.fill('#rt', '21:00'); await tap('Save reminder'); await p.locator('#r-rems').getByText('9:00 pm').waitFor(); await p.locator('#r-rems').getByText('Every day').waitFor()
  await p.locator('[data-a=took]').first().check(); await shot('7-remind')
  await tap('Track'); for (const d of ['2026-09-01', '2026-10-20']) { await p.fill('#pd', d); await tap('Save date') } await p.getByText('49 days').waitFor(); await shot('8-track')
  await open('visit'); await p.locator('#q0').check(); assert.match(await p.textContent('#sum'), /Metformin[\s\S]*1\. Could these signs/); await shot('9-visit')
  // Back link, then the browser's own back button, retrace Visit < Home < Track.
  const on = async t => assert.equal((await p.textContent('#nav [aria-current]')).trim().endsWith(t), true, t)
  await on('Home'); await tap('Back'); await p.locator('#cycle').waitFor(); await on('Home')
  await p.goBack(); await p.getByText('Your periods and signs').waitFor(); await on('Track')
  await tap('Account'); await shot('9b-account'); await tap('Back'); await on('Track')
  await p.waitForTimeout(800); await p.reload(); await begin(); await p.locator('#cycle').waitFor(); assert.equal(await p.locator('.tip').count(), 0)
  await p.waitForTimeout(300); assert.match(await p.textContent('#main'), /Medicines today/)
  assert.equal(await p.locator('.back').count(), 0, 'Home has no back link')
  assert.deepEqual(await p.$$eval('.helpline a', a => a.map(x => x.getAttribute('href'))), ['tel:14416', 'tel:18008914416']); assert.ok(await p.locator('.helpline .flag').isVisible())
  await p.locator('.helpline').scrollIntoViewIfNeeded(); await shot('9c-helpline')
  await p.locator('[data-a=openTip]').click(); await p.locator('.tip').waitFor(); await tap('Done'); await p.locator('#cycle').waitFor()
  await p.goto(url + '?open=remind'); await tap('Back'); await p.locator('#cycle').waitFor()
  await p.goto(url + 'admin'); await p.getByText('Page not found').waitFor()
  await p.goto(url + 'admin?admin'); await p.getByText('Who is using Companion+').waitFor(); await shot('10-admin')
  await p.setViewportSize({ width: 1200, height: 800 }); await shot('11-admin-wide')
  await p.setViewportSize({ width: 360, height: 740 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.goto(url); await begin(); await p.locator('#nav button').first().waitFor(); await shot('12-dark')
  await tap('Account'); await p.getByText('Delete my account').first().click(); await p.fill('#sure', 'DELETE'); await p.locator('[data-a=wipe]').click(); await begin(); await p.getByText('Health is a state of complete').waitFor()
  assert.deepEqual(errors, []); console.log('UI walkthrough passed')
} catch (e) { await p.screenshot({ path: `${out}/fail.png` }); console.error(e, errors); process.exitCode = 1 }
await b.close(); await srv.close()
