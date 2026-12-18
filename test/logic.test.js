import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../src/logic.js'
import { SIGNS, RED, TIPS, MEDS } from '../src/content.js'

const a = o => ({ age: '18 to 44', since: 'Over 8 years', horm: 'No', gap: '21 to 35', long: 'No', count: '8 or more', signs: [], red: [], ...o })

test('check: no signs', () => assert.equal(L.judge(a()).ask, false))
test('check: cycle and androgen signs', () => assert.match(L.judge(a({ gap: '36 to 45', signs: [SIGNS[0]] })).title, /^Yes/))
test('check: 36 to 45 days is usual 1-3 years after first period', () => assert.equal(L.judge(a({ since: '1-3 years', gap: '36 to 45', count: 'Fewer than 8' })).ask, false))
test('check: 90-day gap counts after the first year', () => assert.equal(L.judge(a({ since: '1-3 years', long: 'Yes' })).ask, true))
test('check: cycles ignored on hormones', () => assert.equal(L.judge(a({ horm: 'Yes', gap: 'Over 45', long: 'Yes' })).ask, false))
test('check: every red flag leads the result', () => RED.forEach(r => { const j = L.judge(a({ red: [r] })); assert.equal(j.act.length, 1); assert.equal(j.title, 'Deal with this first') }))
test('gaps cross months and leap years', () => assert.deepEqual(L.gaps(['2024-02-10', '2024-03-10']).map(x => x.n), [29]))
test('60 different tips, no repeat for 60 days', () => {
  assert.equal(new Set(TIPS.map(t => t.title)).size, 60)
  const days = Array.from({ length: 60 }, (_, i) => L.tipIndex(L.iso(new Date(2026, 11, 16 + i)), 60))
  assert.equal(new Set(days).size, 60)
})
test('prescription search finds brands and ignores filler', () => {
  const is = L.matcher('Tab Glycomet 500mg after food, Krimson 35')
  assert.deepEqual(MEDS.filter(x => is(`${x.n} ${x.b} ${x.k}`)).map(x => x.n), ['Metformin', 'Cyproterone + ethinylestradiol'])
})
test('bad saved data is repaired', () => { const s = L.clean({ periods: ['x', '2026-01-02'], ans: {}, path: 'zz', notes: [null] }); assert.deepEqual([s.periods, s.ans.signs, s.path, s.notes], [['2026-01-02'], [], '', []]) })
test('csv neutralises formulas', () => assert.equal(L.csv([['=1+1', 'a,"b"']]), `'=1+1,"a,""b"""`))
test('empty notes are dropped, so no Remove shows for nothing', () => {
  const n = L.clean({ notes: [{ d: '2026-12-01', s: [], t: '' }, { d: '2026-12-02', s: [], t: '   ' }, { d: '2026-12-03', s: ['Acne'], t: '' }, { d: '2026-12-04', s: [], t: 'Tired after work' }] }).notes
  assert.deepEqual(n.map(x => x.d), ['2026-12-03', '2026-12-04'])
})
