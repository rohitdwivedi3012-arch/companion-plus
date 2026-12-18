// The sign-up rules shown as ticks on the page and checked again by the account function.
import test from 'node:test'
import assert from 'node:assert/strict'
import { usernameRules, passwordRules, passes, emailOk, normAnswer, answerOk } from '../supabase/functions/_shared/rules.js'

const failed = rules => rules.filter(r => !r[1]).map(r => r[0])

test('username: 8 to 20 letters and numbers', () => {
  for (const u of ['Asha2026', 'abcdefgh', 'Asha2026Asha2026Asha']) assert.ok(passes(usernameRules(u)), u)
  for (const u of ['', 'Asha', 'A12345678901234567890', 'Asha 2026', 'asha_2026', 'asha.2026', 'Āsha2026x']) assert.ok(!passes(usernameRules(u)), u)
})
test('username: not an email or a phone number', () => {
  assert.deepEqual(failed(usernameRules('asha@mail.com')), ['Letters and numbers only, no spaces', 'Not your email or phone number'])
  assert.deepEqual(failed(usernameRules('9876543210')), ['Not your email or phone number'])
  assert.deepEqual(failed(usernameRules('asha9876543210')), ['Not your email or phone number'])
  assert.ok(passes(usernameRules('asha987654321')), '9 digits in a row is fine')
})
test('username: an empty box shows every rule as not met', () => assert.equal(failed(usernameRules('')).length, 3))

test('password: every rule from the story', () => {
  const ok = 'Sun$hine9'
  assert.ok(passes(passwordRules(ok, 'Asha2026')))
  assert.deepEqual(failed(passwordRules('Sun$hi1', '')), ['8 to 20 characters'])
  assert.deepEqual(failed(passwordRules('Sun$hine9Sun$hine9xyz', '')), ['8 to 20 characters'])
  assert.deepEqual(failed(passwordRules('sun$hine9', '')), ['At least 1 capital letter (A–Z)'])
  assert.deepEqual(failed(passwordRules('SUN$HINE9', '')), ['At least 1 small letter (a–z)'])
  assert.deepEqual(failed(passwordRules('Sunshine9', '')), ['At least 1 of these: $ % @ & !'])
  for (const c of '$%@&!') assert.ok(passes(passwordRules(`Sunshine9${c}`, '')), c)
  assert.deepEqual(failed(passwordRules('Sunshine9#', '')), ['At least 1 of these: $ % @ & !'], '# is allowed but doesn’t count')
})
test('password: “aaa” fails, “aba” and “aa” are fine', () => {
  assert.deepEqual(failed(passwordRules('Suuun$hine', '')), ['No character 3 times in a row, like “aaa”'])
  assert.deepEqual(failed(passwordRules('Sun$$$hine', '')), ['No character 3 times in a row, like “aaa”'])
  assert.ok(passes(passwordRules('Suun$hinea', '')))
  assert.ok(passes(passwordRules('Sasas$hine', '')))
  assert.ok(passes(passwordRules('SuuU$hinea', '')), 'capitals count as different characters')
})
test('password: must not contain the username, whatever the capitals', () => {
  const r = 'Doesn’t contain your username'
  assert.deepEqual(failed(passwordRules('Asha2026$', 'Asha2026')), [r])
  assert.deepEqual(failed(passwordRules('x!ASHA2026', 'Asha2026')), [r])
  assert.ok(passes(passwordRules('Sun$hine9', 'Asha2026')))
})
test('password: an empty box shows every rule as not met', () => assert.equal(failed(passwordRules('', 'Asha2026')).length, 6))

test('email and answers', () => {
  assert.ok(emailOk(' asha@example.com ')); assert.ok(!emailOk('asha@')); assert.ok(!emailOk('asha example.com')); assert.ok(!emailOk(''))
  assert.equal(normAnswer('  Bruno   The Dog '), 'bruno the dog')
  assert.ok(answerOk('x')); assert.ok(!answerOk('   ')); assert.ok(!answerOk('x'.repeat(61)))
})
