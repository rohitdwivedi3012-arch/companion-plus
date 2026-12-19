// Pure functions: dates, the check, and the doctor summary. Tested in test/logic.test.js.
import { SIGNS, RED, QUESTIONS } from './content.js'

const pad = n => String(n).padStart(2, '0')
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => iso(new Date())
export const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 }
export const nice = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}` }
export const tipIndex = (day, n) => dayNum(day) % n
export const gaps = periods => periods.slice(1).map((p, i) => ({ from: periods[i], n: dayNum(p) - dayNum(periods[i]) }))
export const upper = ans => ans.since === '1-3 years' ? 45 : 35

// moods are kept only while moodSave is on: { '2026-12-19': 'good' | 'unsure' | 'bad' }.
export const MOODS = ['good', 'unsure', 'bad']
export const blank = () => ({ path: '', ans: { signs: [], red: [] }, result: false, done: [], qs: [], own: [], periods: [], notes: [], taken: {}, seen: '', moodSave: false, moods: {}, appts: [], meds: {} })
export function clean(o) {
  const b = blank(), isDay = d => /^\d{4}-\d\d-\d\d$/.test(d)
  if (o && typeof o === 'object') for (const k in b) if (o[k] != null && typeof o[k] === typeof b[k] && Array.isArray(o[k]) === Array.isArray(b[k])) b[k] = structuredClone(o[k])
  for (const k of ['signs', 'red']) if (!Array.isArray(b.ans[k])) b.ans[k] = []
  if (!['', 'pre', 'post'].includes(b.path)) b.path = ''
  b.periods = b.periods.filter(isDay).sort()
  // A note with no signs and no text has nothing to show or remove, so it is dropped.
  b.notes = b.notes.filter(n => n && isDay(n.d) && Array.isArray(n.s) && (n.s.length > 0 || String(n.t ?? '').trim() !== ''))
  // Without the user's yes, no mood is kept, whatever was saved before. Only the last 60 days are kept.
  const from = iso(new Date(Date.now() - 60 * 864e5))
  b.moods = b.moodSave ? Object.fromEntries(Object.entries(b.moods).filter(([d, m]) => isDay(d) && d >= from && MOODS.includes(m)).sort()) : {}
  b.appts = b.appts.filter(a => a && typeof a.id === 'string' && Number.isInteger(a.doc) && isDay(a.d) && /^\d\d:\d\d$/.test(a.t)).slice(-50)
  // Phase 7: medicines taken, by day, for the last 60 days.
  b.meds = Object.fromEntries(Object.entries(b.meds).filter(([d, l]) => isDay(d) && d >= from && Array.isArray(l))
    .map(([d, l]) => [d, l.filter(x => x && typeof x.n === 'string' && x.n.trim() && /^\d\d:\d\d$/.test(x.t)).map(x => ({ n: x.n.trim().slice(0, 60), t: x.t })).slice(0, 30)])
    .filter(([, l]) => l.length).sort())
  return b
}

// Phase 2: the last 4 months of periods.
// The last n months as 'YYYY-MM', oldest first, ending with this month.
export const lastMonths = (n, now = new Date()) => Array.from({ length: n }, (_, i) => iso(new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1)).slice(0, 7))
export const monthName = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'long' }) }
// Which of this month and the 3 before have a period start, and once all 4 do, the gaps between
// the starts in that time. The cycle needs a look when the gaps differ by more than 10 days
// (irregular), or the average is outside the usual 21 days to `top` (35, or 45 soon after a first period).
export function cycleStats(periods, top = 35, now = new Date()) {
  const months = lastMonths(4, now), logged = months.map(m => periods.some(p => p.startsWith(m)))
  if (!logged.every(Boolean)) return { months, logged, ready: false }
  const g = gaps(periods.filter(p => p >= months[0] + '-01')).map(x => x.n)
  const avg = Math.round(g.reduce((a, b) => a + b, 0) / g.length), lo = Math.min(...g), hi = Math.max(...g)
  const flag = hi - lo > 10 ? 'irregular' : avg > top ? 'long' : avg < 21 ? 'short' : ''
  return { months, logged, ready: true, gaps: g, avg, lo, hi, flag }
}
// Days past the usual next start, counted only when it is more than 10 days.
export function lateBy(periods, usual, now = new Date()) {
  const last = periods.at(-1)
  if (!last) return 0
  const over = dayNum(iso(now)) - dayNum(last) - usual
  return over > 10 ? over : 0
}

// The last n days as dates, oldest first, ending today.
export const lastDays = (n, end = new Date()) => Array.from({ length: n }, (_, i) => { const t = new Date(end); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - (n - 1 - i)); return iso(t) })
export const weekday = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getDay() }

// Booking: a slot is free if it isn't in the past and the user hasn't already got one then with that doctor.
export function slotProblem(doc, d, t, appts, now = new Date()) {
  if (!d) return 'Pick a date first.'
  if (!isDayStr(d)) return 'Pick a date from the calendar.'
  if (d < iso(now)) return 'That date has passed. Pick today or a later date.'
  if (dayNum(d) - dayNum(iso(now)) > 60) return 'You can book up to 60 days ahead.'
  if (!doc.days.includes(weekday(d))) return `${doc.name} doesn’t see patients on ${WEEK[weekday(d)]}s. Pick another date.`
  if (!t) return 'Pick a time.'
  if (d === iso(now) && t <= `${pad(now.getHours())}:${pad(now.getMinutes())}`) return 'That time has passed. Pick a later time.'
  if (appts.some(a => a.d === d && a.t === t)) return 'You already have an appointment at that time.'
  return ''
}
// Phase 4: upcoming appointments (soonest first) and past ones (latest first). One that started
// earlier today counts as past.
export function splitAppts(appts, now = new Date()) {
  const at = `${iso(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}`, key = a => `${a.d} ${a.t}`
  const soon = appts.filter(a => key(a) > at).sort((a, b) => key(a).localeCompare(key(b)))
  const past = appts.filter(a => key(a) <= at).sort((a, b) => key(b).localeCompare(key(a)))
  return { soon, past }
}
// A Google Calendar link that opens a new event, filled in, for the user to save. Times are the
// appointment's local times, 30 minutes long, in the phone's time zone.
export function gcal(a, doc, tz = 'Asia/Kolkata') {
  const [y, mo, dd] = a.d.split('-').map(Number), [h, m] = a.t.split(':').map(Number)
  const local = x => `${iso(x).replace(/-/g, '')}T${pad(x.getHours())}${pad(x.getMinutes())}00`
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Appointment with ${doc.name} (${doc.spec})`,
    dates: `${local(new Date(y, mo - 1, dd, h, m))}/${local(new Date(y, mo - 1, dd, h, m + 30))}`,
    ctz: tz,
    location: doc.place,
    details: `Booking reference ${a.id}. Fee ₹${doc.fee}, paid at the clinic. A sample booking made in the Companion+ prototype.`,
  })
  return 'https://calendar.google.com/calendar/render?' + q
}
// Phase 5: the activities that earn coins this month (the database checks them again).
//   period: a period start in this month; three: one in each of the 3 months before;
//   appt: an appointment booked this month.
export const REWARD = 10, GIFT = 50
export function rewardKinds(S, now = new Date()) {
  const [m3, m2, m1, m0] = lastMonths(4, now), today = iso(now), has = m => S.periods.some(p => p.startsWith(m + '-') && p <= today)
  return [has(m0) && 'period', has(m1) && has(m2) && has(m3) && 'three', S.appts.some(a => (a.made || '').startsWith(m0 + '-')) && 'appt'].filter(Boolean)
}
// Phase 6: what a file really is, from its first bytes, not its name. Only JPG, PNG and PDF.
export function fileKind(b) {
  const at = (i, ...x) => x.every((v, j) => b[i + j] === v)
  return at(0, 0xff, 0xd8, 0xff) ? 'jpg' : at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? 'png' : at(0, 0x25, 0x50, 0x44, 0x46, 0x2d) ? 'pdf' : ''
}
export const FILE_TYPES = { jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }
export const FILE_MAX = 10 * 1024 * 1024
export const fileSize = n => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`
// Phase 7: which of today's reminder medicines are still to take, and whether anything was taken today.
export function medsDue(rems, taken, logged, now = new Date()) {
  const d = iso(now), at = `${pad(now.getHours())}:${pad(now.getMinutes())}`, ticked = taken[d] || []
  const due = rems.filter(r => r.active && r.days.includes(now.getDay()))
  return { late: due.filter(r => !ticked.includes(r.id) && r.at.slice(0, 5) <= at), any: ticked.length > 0 || (logged[d] || []).length > 0, due: due.length }
}
const isDayStr = d => /^\d{4}-\d\d-\d\d$/.test(d)
export const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const needed = ans => ans.since === 'Not started yet' ? ['age', 'since'] : QUESTIONS.map(q => q[0])

export function judge(a) {
  const why = [], notes = [], act = []
  const red = i => a.red.includes(RED[i]), sign = i => a.signs.includes(SIGNS[i])
  if (red(0) || red(1)) act.push('Get medical care today for very heavy bleeding or severe pain. In India, call 112 in an emergency.')
  if (red(2)) act.push('Take a pregnancy test. If it is positive and you have pain or bleeding, get care today.')
  if (red(3)) act.push('See a doctor within days. Fast changes in hair or voice need checking for causes other than PCOS.')
  if (red(4)) act.push('See a doctor soon. Bleeding after a year without periods always needs checking.')
  let cycle = false
  if (a.since === 'Not started yet') { cycle = true; why.push('Periods that haven’t started by 15 should be looked into.') }
  else if (a.horm === 'Yes') notes.push('Hormonal contraception, pregnancy and breastfeeding change bleeding, so your cycle answers aren’t counted here.')
  else if (a.since === 'Under 1 year') notes.push('Irregular periods are normal in the first year. A first period after 15 is still worth mentioning to a doctor.')
  else {
    const early = a.since === '1-3 years'
    if (a.gap === 'Under 21' || a.gap === 'Over 45' || (!early && a.gap === '36 to 45')) { cycle = true; why.push(`Your periods are usually outside the 21 to ${early ? 45 : 35} day range expected at your stage.`) }
    if (a.long === 'Yes') { cycle = true; why.push('You had a gap of more than 90 days.') }
    if (!early && a.count === 'Fewer than 8') { cycle = true; why.push('You had fewer than 8 periods in a year.') }
    if (!cycle && a.gap === 'Changes a lot') notes.push('You said your gaps change a lot. Log three or more start dates to see whether they fall outside the usual range.')
  }
  const andro = sign(0) || sign(1) || sign(2)
  if (andro) why.push('You have skin or hair signs that can come from higher androgens: ' + [0, 1, 2].filter(sign).map(i => SIGNS[i].toLowerCase()).join('; ') + '.')
  if (sign(3)) why.push('Dark, velvety skin can be a sign of insulin resistance. Ask for a blood sugar test.')
  if (sign(4)) notes.push('Mention the weight change. Thyroid problems and some medicines can also cause it.')
  if (sign(5)) notes.push('Family history is worth telling the doctor.')
  if (a.age === '45 or over') notes.push('From the mid-40s, changing periods can also be the start of menopause.')
  if (['Under 1 year', '1-3 years', '3-8 years'].includes(a.since)) notes.push('Within 8 years of a first period, ultrasound and AMH are not recommended for diagnosing PCOS.')
  const ask = cycle || andro || sign(3), both = cycle && andro
  return {
    act, why, notes, ask,
    title: act.length ? 'Deal with this first' : both ? 'Yes, worth asking a doctor' : ask ? 'Worth asking a doctor' : 'Nothing here points strongly to PCOS',
    lead: both ? 'You have two of the signs doctors look for. Other conditions can cause them too, so this is a reason to be assessed, not a diagnosis.'
      : ask ? 'You have at least one sign that deserves a proper look. This is not a diagnosis.'
      : 'Keep logging your periods. See a doctor anyway if something bothers you or changes.',
  }
}

const LABEL = { age: 'Age', since: 'First period', horm: 'Hormonal contraception, pregnant or breastfeeding', gap: 'Usual days between periods', long: 'Gap over 90 days in past year', count: 'Periods in past 12 months' }
export function summary(S, questions, meds = []) {
  const a = S.ans, g = gaps(S.periods)
  const o = ['For my doctor, ' + nice(today()), S.path === 'post' ? 'I have been told I have PCOS.' : 'I have not been diagnosed. I would like to know if this could be PCOS.']
  if (S.periods.length) o.push('Last period started: ' + nice(S.periods.at(-1)))
  if (g.length) o.push('Recent gaps between periods: ' + g.slice(-6).map(x => x.n).join(', ') + ' days')
  if (meds.length) o.push('Medicines I have reminders for: ' + [...new Set(meds)].join(', '))
  if (S.result) {
    for (const k of needed(a)) if (a[k]) o.push(`${LABEL[k]}: ${a[k]}${k === 'since' && a[k] !== 'Not started yet' ? ' ago' : ''}`)
    if (a.signs.length + a.red.length) o.push('Signs: ' + [...a.signs, ...a.red].join('; '))
  }
  const c = {}
  S.notes.forEach(n => n.s.forEach(x => c[x] = (c[x] || 0) + 1))
  if (Object.keys(c).length) o.push('Logged: ' + Object.entries(c).map(([k, v]) => `${k} (${v} ${v > 1 ? 'times' : 'time'})`).join(', '))
  if (questions.length) o.push('', 'My questions:', ...questions.map((q, i) => `${i + 1}. ${q}`))
  return o.join('\n')
}

const SKIP = /^(and|the|for|tab|tabs|tablet|tablets|cap|capsule|daily|days|day|once|twice|after|before|food|with|what|how|does|mean|\d+|\d*mg)$/
export function matcher(query) {
  const ws = query.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !SKIP.test(w))
  return text => {
    if (!query.trim()) return true
    const x = text.toLowerCase().split(/[^a-z0-9]+/)
    return ws.some(w => x.some(y => y === w || (w.length > 3 && y.startsWith(w))))
  }
}

// Names come from users, so stop a spreadsheet from running one as a formula.
export const csv = rows => rows.map(r => r.map(v => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}).join(',')).join('\r\n')
