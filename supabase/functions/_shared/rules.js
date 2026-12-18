// Sign-up rules, shared by the page (live ticks) and the account function (the real check).
// Each rule is [what the user reads, passed?].
const len = s => [...s].length

export const SPECIALS = '$ % @ & !'

export function usernameRules(u = '') {
  return [
    ['8 to 20 characters', len(u) >= 8 && len(u) <= 20],
    ['Letters and numbers only, no spaces', u !== '' && /^[A-Za-z0-9]+$/.test(u)],
    ['Not your email or phone number', u !== '' && !/@/.test(u) && !/[0-9]{10}/.test(u)],
  ]
}

export function passwordRules(p = '', u = '') {
  return [
    ['8 to 20 characters', len(p) >= 8 && len(p) <= 20],
    ['At least 1 capital letter (A–Z)', /[A-Z]/.test(p)],
    ['At least 1 small letter (a–z)', /[a-z]/.test(p)],
    [`At least 1 of these: ${SPECIALS}`, /[$%@&!]/.test(p)],
    ['No character 3 times in a row, like “aaa”', p !== '' && !/(.)\1\1/su.test(p)],
    ['Doesn’t contain your username', p !== '' && !(u && p.toLowerCase().includes(u.toLowerCase()))],
  ]
}

export const passes = rules => rules.every(r => r[1])
export const emailOk = m => typeof m === 'string' && m.trim().length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.trim())
export const normAnswer = a => String(a ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
export const answerOk = a => { const n = normAnswer(a); return n.length >= 1 && n.length <= 60 }
