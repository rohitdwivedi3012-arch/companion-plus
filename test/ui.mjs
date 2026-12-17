// Walks through the demo build at phone size. Usage: node test/ui.mjs <folder for screenshots>
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const out = process.argv[2], srv = await preview({ build: { outDir: 'dist-demo' }, preview: { port: 4199 } })
const url = 'http://localhost:4199/', b = await chromium.launch({ channel: 'msedge' })
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage(), errors = []
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
const tap = t => p.getByRole('button', { name: t, exact: true }).first().click()
const shot = async n => {
  const w = await p.evaluate(() => { const m = document.querySelector('#main'); return m.scrollWidth - m.clientWidth })
  assert.ok(w <= 0, `${n} is ${w}px too wide`)
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${n}.png` })
}
try {
  await p.goto(url); await p.getByText('Health is a state of complete').waitFor(); await shot('1-login')
  await tap('Continue with Google'); await p.getByText('Before you start').waitFor()
  await p.fill('#name', '<b>Asha</b>'); await tap('Start'); assert.match(await p.textContent('#toast'), /18/)
  await p.check('#adult'); await p.check('#agree'); await shot('2-join'); await tap('Start')
  await p.getByText('Hello, <b>Asha</b>').waitFor(); await p.getByText('Something feels off').click()
  await p.locator('.tip').waitFor(); await shot('3-tip'); await tap('Start my day')
  await tap('Period started today'); await shot('4-home')
  await tap('Check'); assert.ok(await p.locator('#toast').isHidden(), 'undo must not outlive the screen')
  for (const [k, v] of Object.entries({ age: '18 to 44', since: 'Over 8 years', horm: 'No', gap: '36 to 45', long: 'Yes', count: 'Fewer than 8' })) await p.locator(`#f-${k}`).getByRole('button', { name: v, exact: true }).click()
  await tap('Acne that keeps coming back'); await tap('See my result'); await p.getByText('Yes, worth asking a doctor').waitFor(); await shot('5-result')
  await tap('Explain'); await p.fill('#find', 'Glycomet 500'); await p.getByText('doesn’t mean you have diabetes').waitFor(); await shot('6-explain')
  await tap('Remind'); await p.fill('#rl', 'Metformin'); await p.fill('#rt', '21:00'); await tap('Save reminder'); await p.getByText('9:00 pm, Every day').waitFor()
  await p.locator('[data-a=took]').first().check(); await shot('7-remind')
  await tap('Track'); for (const d of ['2026-09-01', '2026-10-20']) { await p.fill('#pd', d); await tap('Save date') } await p.getByText('49 days').waitFor(); await shot('8-track')
  await tap('Visit'); await p.locator('#q0').check(); assert.match(await p.textContent('#sum'), /Metformin[\s\S]*1\. Could these signs/); await shot('9-visit')
  // Back link, then the browser's own back button, retrace Visit < Track < Remind.
  const on = async t => assert.equal((await p.textContent('#nav [aria-current]')).trim(), t)
  await tap('Back'); await p.getByText('Your periods and signs').waitFor(); await on('Track')
  await p.goBack(); await p.getByText('Never wonder if you took it').waitFor(); await on('Remind')
  await tap('Account'); await shot('9b-account'); await tap('Back'); await on('Remind')
  await p.waitForTimeout(800); await p.reload(); await p.locator('#cycle').waitFor(); assert.equal(await p.locator('.tip').count(), 0)
  await p.waitForTimeout(300); assert.match(await p.textContent('#main'), /Medicines today/)
  assert.equal(await p.locator('.back').count(), 0, 'Home has no back link')
  await p.goto(url + '?open=remind'); await tap('Back'); await p.locator('#cycle').waitFor()
  await p.goto(url + 'admin'); await p.getByText('Page not found').waitFor()
  await p.goto(url + 'admin?admin'); await p.getByText('Who is using Companion+').waitFor(); await shot('10-admin')
  await p.setViewportSize({ width: 1200, height: 800 }); await shot('11-admin-wide')
  await p.setViewportSize({ width: 360, height: 740 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.goto(url); await p.locator('#nav button').first().waitFor(); await shot('12-dark')
  await tap('Account'); await p.getByText('Delete my account').first().click(); await p.fill('#sure', 'DELETE'); await p.locator('[data-a=wipe]').click(); await p.getByText('Health is a state of complete').waitFor()
  assert.deepEqual(errors, []); console.log('UI walkthrough passed')
} catch (e) { await p.screenshot({ path: `${out}/fail.png` }); console.error(e, errors); process.exitCode = 1 }
await b.close(); await srv.close()
