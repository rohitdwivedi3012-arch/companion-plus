import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/mukta/latin-400.css'
import '@fontsource/mukta/latin-700.css'
import './style.css'
import * as C from './content.js'
import * as L from './logic.js'
import { ART, FLAG, SCENE, board, plus } from './art.js'
import { intro } from './intro.js'
import { files } from './files.js'
import * as R from '../supabase/functions/_shared/rules.js'

const { api } = import.meta.env.MODE === 'demo' ? await import('./demo.js') : await import('./api.js')
const $ = s => document.querySelector(s)
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const app = $('#app')

let S = L.blank(), user = null, me = null, rev = 0, rems = [], push = false
// Things on screen that aren't saved.
const U = { view: 'loading', tab: 'home', draft: '', find: '', sym: [], note: '', pop: '', rl: '', rt: '', rd: [0, 1, 2, 3, 4, 5, 6], rn: false, name: '', tip: null, err: '',
  // The sign-up, log-in and forgot pages: typed values, errors under each box, and where in the steps.
  f: {}, fe: {}, show: {}, step: 'ask', opts: null, found: null, token: '', got: '',
  // After login: today's face, the chat (never saved), and the booking being made.
  mood: '', moodGo: false, chat: [], chatHello: '', chatBusy: false, chatErr: '', left: null, msg: '', crisis: false, pick: {}, booked: null, changed: false,
  // Phase 2: the month shown on the cycle calendar ('' is this month) and the booking page's filter.
  cal: '', docFilter: '',
  // Phase 5: coins (undefined while loading, null if they didn't load), the gift being ordered and its form.
  rw: undefined, gift: '', o: {}, oe: {}, ordering: false, ordered: null,
  // Phase 6: the prescriptions on this device (undefined while loading, null if the browser refused), the
  // file being added, and the one open in the viewer. Phase 7: the medicine being added.
  rx: undefined, rxNew: null, rxErr: '', rxd: '', rxv: '', rxSee: '', medN: '', medT: '' }

/* ---------- saving ---------- */
let dirty = false, saving = false, timer
function save() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500) }
async function flush() {
  if (saving || !dirty || !user) return
  saving = true; dirty = false
  try {
    const r = await api.save(user.id, S, rev)
    if (r == null) {
      const e = await api.load()
      S = L.clean(e?.data); rev = e?.rev ?? 0; dirty = false; draw()
      toast('You changed something on another device, so this page was refreshed. Please redo your last change.')
    } else rev = r
    $('#offline').hidden = true
  } catch { dirty = true; $('#offline').hidden = false; clearTimeout(timer); timer = setTimeout(flush, 8000) }
  saving = false
  if (dirty && $('#offline').hidden) flush()
}
async function refresh() {
  if (dirty || saving || U.view !== 'app') return
  try {
    const e = await api.load()
    if (e && e.rev !== rev && !dirty && !saving) { S = L.clean(e.data); rev = e.rev; draw() }
  } catch {}
}

/* ---------- time on screen ---------- */
let visit, seenAt = 0, from = 0
function track() {
  if (document.hidden) return
  const now = Date.now()
  if (!visit || now - seenAt > 30 * 60e3) { visit = crypto.randomUUID(); api.ping(visit, 0).catch(() => {}) }
  from = seenAt = now
}
function ping() {
  if (!visit || !from || U.view !== 'app') return
  const now = Date.now(), secs = Math.round((now - from) / 1000)
  from = seenAt = now
  if (secs > 0) api.ping(visit, Math.min(secs, 60)).catch(() => {})
}
setInterval(() => { if (!document.hidden) ping() }, 30e3)

/* ---------- small pieces ---------- */
const btn = (a, t, c = 'go', v = '') => `<button class="${c}" data-a="${a}" data-v="${esc(v)}">${t}</button>`
const chips = (a, list, on) => `<div class="chips">${list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<button data-a="${a}" data-v="${esc(v)}" aria-pressed="${on.map(String).includes(String(v))}">${esc(t)}</button>` }).join('')}</div>`
const tick = (id, a, v, on, label, sub = '', extra = '') => `<div class="li ${on && a !== 'q' ? 'done' : ''}"><input type="checkbox" id="${id}" data-a="${a}" data-v="${esc(v)}" ${on ? 'checked' : ''}><div><label for="${id}">${label}</label>${sub && `<div class="s">${sub}</div>`}</div>${extra}</div>`
const brand = `<b class="brand">${plus()}Companion+</b>`
const back = `<button class="back" data-a="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Back</button>`
const card = (body, c = '') => `<section class="card ${c}">${body}</section>`
const page = (title, sub = '') => `<header class="hero">${back}<h1>${title}</h1>${sub && `<p>${sub}</p>`}</header>`
// Sign-up and log-in pieces. Every box has an error line under it that stays empty until needed.
const NET = 'Sorry for the inconvenience caused, Please come back after sometime'
const EMPTY = 'Password can not be empty', MISMATCH = 'Password Mismatch'
const head = (title, sub = '') => `<header class="hero"><button class="back" data-a="goBack"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Back</button><h1>${title}</h1>${sub && `<p>${sub}</p>`}</header>`
const err = id => `<p class="err" id="${id}-err" ${['form', 'consent'].includes(id) ? 'role="alert"' : ''} ${U.fe[id] ? '' : 'hidden'}>${esc(U.fe[id] ?? '')}</p>`
const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'
// The eye button shows or hides what was typed in a password box. type="button" keeps it from sending the form.
const peek = id => `<button type="button" class="peek" data-a="peek" data-v="${id}" aria-controls="${id}" aria-pressed="${!!U.show[id]}" aria-label="${U.show[id] ? 'Hide' : 'Show'} password"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${EYE}${U.show[id] ? 'M4 4l16 16' : ''}"/></svg></button>`
const field = (id, label, type, more = '') => {
  const pw = type === 'password', box = `<input id="${id}" type="${pw && U.show[id] ? 'text' : type}" data-f value="${esc(U.f[id] ?? '')}" aria-describedby="${id}-err${/^s[up]$/.test(id) ? ` ${id}-rules` : ''}" ${U.fe[id] ? 'aria-invalid="true"' : ''} ${more}>`
  return `<label class="f" for="${id}">${label}</label>${pw ? `<div class="pw">${box}${peek(id)}</div>` : box}${err(id)}`
}
const MARK = { yes: 'M5 12l5 5 9-10', no: 'M7 7l10 10M17 7L7 17' }
const ruleItems = list => list.map(([t, ok]) => `<li class="${ok ? 'yes' : 'no'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[ok ? 'yes' : 'no']}"/></svg>${t}<span class="vh">${ok ? ': met' : ': not met yet'}</span></li>`).join('')
const rules = (id, list) => `<ul class="rules" id="${id}-rules" aria-label="Guidelines">${ruleItems(list)}</ul>`
const answerForm = act => `<form data-submit="${act}" novalidate>${card(`${U.found.map(q => field('fa' + q.id, esc(q.text), 'text', 'maxlength="60" autocomplete="off"')).join('')}<button class="go wide" type="submit">Continue</button>${err('form')}`)}</form>`
const BIGTICK = '<svg class="bigtick" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="44"/><path d="M28 50l13 13 27-29"/></svg>'
const lockText = m => `Too many wrong tries. This is locked for ${count(m, 'minute')}. Please try again later.`
const leftText = (what, n) => `${what} ${count(n, 'try', 'tries')} left before it locks for 15 minutes.`
const GLYPH = { cal: 'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', list: 'M5 7h14M5 12h14M5 17h9', tick: 'M5 12l5 5 9-10' }
const badge = (g, text) => `<span class="badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[g]}"/></svg>${text}</span>`
const media = (art, tint, ...badges) => `<span class="media ${tint}">${art}<span class="badges">${badges.join('')}</span></span>`
// A picture card: picture, title, then up to two quiet lines and some tags.
const pic = (a, v, m, title, kind = '', meta = '', tags = '') => `<button class="pic" data-a="${a}" data-v="${v}">${m}<b>${title}</b>${kind && `<span>${kind}</span>`}${meta && `<small>${meta}</small>`}${tags && `<span class="tags">${tags}</span>`}</button>`
const rail = (id, cards, c = '') => `<div class="rail ${c}" id="${id}">${cards.join('')}</div>`
const DROP = '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M12 2C8 9 4 13 4 18a8 8 0 0 0 16 0c0-5-4-9-8-16z"/></svg>'
// P2-1: a month calendar. Tap the day a period started; tap it again to undo. Future days can't be picked.
const thisMonth = () => L.today().slice(0, 7)
const moveMonth = (m, by) => { const [y, mo] = m.split('-').map(Number); return L.iso(new Date(y, mo - 1 + by, 1)).slice(0, 7) }
const EARLIEST = () => moveMonth(thisMonth(), -11)
function calendar() {
  const m = U.cal || thisMonth(), [y, mo] = m.split('-').map(Number), n = new Date(y, mo, 0).getDate(), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7, today = L.today()
  const days = Array.from({ length: n }, (_, i) => {
    const d = `${m}-${String(i + 1).padStart(2, '0')}`, on = S.periods.includes(d), future = d > today
    return `<button class="cday ${d === today ? 'today' : ''} ${d === U.pop ? 'pop' : ''}" data-a="day" data-v="${d}" aria-pressed="${on}" ${future ? 'disabled' : ''} aria-label="${new Date(y, mo - 1, i + 1).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}${d === today ? ', today' : ''}${on ? ', period started' : ''}"><b>${i + 1}</b>${on ? DROP : ''}</button>`
  }).join('')
  const has = S.periods.some(p => p.startsWith(m))
  return `<div class="cal" id="cal"><div class="cal-head"><button class="cal-move" data-a="calMove" data-v="-1" aria-label="Previous month" ${m <= EARLIEST() ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h3 aria-live="polite">${L.monthName(m)} ${y}</h3><button class="cal-move" data-a="calMove" data-v="1" aria-label="Next month" ${m >= thisMonth() ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>
<div class="cal-grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<i aria-hidden="true">${d[0]}</i>`).join('')}${'<span aria-hidden="true"></span>'.repeat(lead)}${days}</div>
${has ? `<p class="logged" role="status">${BADGE_TICK}${m === thisMonth() ? `Your current month cycle is logged (${L.monthName(m)}).` : `Your ${L.monthName(m)} cycle is logged.`}</p>` : `<p class="s cal-hint">${m === thisMonth() ? 'Tap the day your period started this month.' : `Tap the day your period started in ${L.monthName(m)}.`}</p>`}</div>`
}
// Opens Google Calendar in a new tab with the appointment filled in; the user taps Save there.
const gcalLink = (a, d, label, c) => `<a class="${c}" href="${esc(L.gcal(a, d, Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'))}" target="_blank" rel="noopener noreferrer">${label}<span class="vh"> (opens in a new tab)</span></a>`
const LOCK = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3M12 15v2"/></svg>'
const PDF_ICON = '<svg class="pdf" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4"/><text x="12" y="17" text-anchor="middle">PDF</text></svg>'
const COIN = '<svg class="coin-svg" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#f5b70a" stroke="#b97f00" stroke-width="3"/><circle cx="24" cy="24" r="14.5" fill="none" stroke="#fff1b8" stroke-width="2"/><path d="M24 14.5l2.7 5.7 6.2.7-4.6 4.2 1.3 6.1-5.6-3.2-5.6 3.2 1.3-6.1-4.6-4.2 6.2-.7z" fill="#fff1b8"/></svg>'
const ICON = d => `<svg class="gift-art" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const GIFT_ART = {
  mug: ICON('M5 8h10v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM15 10h1.5a2.5 2.5 0 0 1 0 5H15M8 3c-1 1.5 1 2.5 0 4M12 3c-1 1.5 1 2.5 0 4'),
  watch: ICON('M9 3h6l1 4H8zM8 17l1 4h6l1-4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 9.5V12l1.8 1.2'),
  chocolates: ICON('M3 9h18v11H3zM3 9l3-4h12l3 4M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01M16 16.5h.01'),
  apparel: ICON('M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z'),
}
let rxUrls = {}
const CAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>'
const BADGE_TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
// P2-3 and P2-4: this month and the 3 before, then the average gap and what it means.
function fourMonths() {
  const top = L.upper(S.ans), st = L.cycleStats(S.periods, top), done = st.logged.filter(Boolean).length
  const chipsHtml = st.months.map((m, i) => `<button class="mchip ${st.logged[i] ? 'on' : ''}" data-a="calTo" data-v="${m}"><span>${st.logged[i] ? BADGE_TICK : '<b aria-hidden="true">+</b>'}</span>${L.monthName(m).slice(0, 3)}<small>${st.logged[i] ? 'Logged' : 'Add'}</small></button>`).join('')
  const head = `<h2>Your last 4 months</h2><p class="sub">${st.ready ? 'All 4 months are logged.' : `${done} of 4 months logged. Add the day your period started in each month to see your average gap.`}</p><div class="steps" aria-hidden="true">${st.logged.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</div><div class="mchips">${chipsHtml}</div>`
  if (!st.ready) return head
  const verdict = S.ans.horm === 'Yes' ? `<p class="s">${C.CYCLE.horm}</p>`
    : st.flag ? `<div class="expert" role="status"><p><b>${st.flag === 'irregular' ? C.CYCLE.irregular(st.lo, st.hi) : st.flag === 'long' ? C.CYCLE.long(st.avg, top) : C.CYCLE.short(st.avg)}</b></p><p>${C.CYCLE.expert}</p>${btn('bookFor', 'Book a doctor', 'go')}</div>`
    : `<p class="fine">${BADGE_TICK}${C.CYCLE.regular}</p>`
  return `${head}<div class="avg" id="avg"><div class="avg-num"><b>${st.avg}</b><span>days on average<br>between periods</span></div><ul class="gaps">${st.gaps.map(n => `<li>${n} days</li>`).join('')}</ul></div>${verdict}`
}
const HELPLINE = `<p class="helpline">In case you are not comfortable speaking, reach out to Tele‑MANAS, reachable anytime on <a href="tel:14416">14416</a> or <a href="tel:18008914416">1800-891-4416</a> ${FLAG}</p>`
// The four choices on Home: [page, title, line under it, icon, tint]
const HUB = [
  ['mood', 'Track your mood', 'Tell us how you feel today', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 14.5c1.9 2 5.1 2 7 0M9 9.5v.5M15 9.5v.5', 'sun'],
  ['cycle', 'Track your cycle', 'Log periods and see your day', 'M12 3C9.5 7.5 6 10.5 6 15a6 6 0 0 0 12 0c0-4.5-3.5-7.5-6-12zM9.5 15.5a2.5 2.5 0 0 0 2.5 2.5', 'blush'],
  ['chat', 'Want to discuss something', 'Chat with Your Companion', 'M4 5h11v8H8l-4 3zM15 9h5v8h-1v3l-3-3h-5v-4', 'mint'],
  ['doctors', 'Book an appointment', 'Pick a doctor and a time', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', 'sky'],
  ['rx', 'Your prescriptions', 'Kept only on this phone', 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5', 'blush'],
  ['rewards', 'Rewards', 'Earn coins, get a gift', 'M4 9h16v4H4zM6 13h12v8H6zM12 9v12M12 9C10 5 6.5 5 6.5 7.2S10 9 12 9zM12 9c2-4 5.5-4 5.5-1.8S14 9 12 9z', 'sun'],
]
// The line under a Home tile: the next appointment, the coins, or how many prescriptions are saved.
const tileSub = (v, sub) => v === 'doctors' && nextAppt() ? nextAppt()
  : v === 'rewards' && U.rw ? `${count(U.rw.coins, 'coin')}${U.rw.coins >= L.GIFT ? ' · Choose a gift' : ''}`
  : v === 'rx' && U.rx?.length ? `${count(U.rx.length, 'prescription')} on this phone` : sub
const MSG_MAX = 1000
// Phase 6: the next appointment as a reminder on Home, opened for its details.
function followUp() {
  const a = appts().soon[0]
  if (!a) return ''
  const d = C.DOCTORS[a.doc], t = L.today(), tmr = L.iso(new Date(Date.now() + 864e5))
  const when = a.d === t ? 'today' : a.d === tmr ? 'tomorrow' : `on ${shortDate(a.d)}`
  return card(`<details class="follow"><summary><span class="disc sky" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg></span><span class="who"><b>Your appointment ${when}</b><small>${d.name} · ${L.clock(a.t)}</small></span></summary><div>
<dl class="facts"><dt>Doctor</dt><dd>${d.name}, ${d.spec}</dd><dt>Date</dt><dd>${longDate(a.d)}</dd><dt>Time</dt><dd>${L.clock(a.t)}</dd><dt>Clinic</dt><dd>${d.place}</dd><dt>Fee</dt><dd>₹${d.fee}, paid at the clinic</dd><dt>Booking reference</dt><dd>${a.id}</dd></dl>
<div class="row">${gcalLink(a, d, 'Add to Google Calendar', 'txt')}${btn('tab', 'See your appointments', 'txt', 'doctors')}${btn('tab', 'Your prescriptions', 'txt', 'rx')}</div></div></details>`, 'follow-card')
}
// Phase 7: medicines taken today, with a reminder when none have been taken.
const nowHM = () => { const n = new Date(); return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` }
function medsCard(ticks) {
  const d = L.today(), m = L.medsDue(rems, S.taken, S.meds), list = S.meds[d] || []
  const week = L.iso(new Date(Date.now() - 7 * 864e5)), takes = m.due > 0 || Object.keys(S.meds).some(k => k >= week && k < d)
  const names = [...new Set([...rems.map(r => r.label), ...C.MEDS.map(x => x.n.split(' (')[0])])]
  const warn = !m.any ? `<div class="expert" role="status"><p><b>${takes ? 'You haven’t taken your medicines today.' : 'No medicines logged today.'}</b></p><p>${m.due ? 'Tick each one below when you take it.' : 'Add each medicine below when you take it, so you don’t miss a dose.'}</p></div>`
    : m.late.length ? `<div class="expert" role="status"><p><b>Not taken yet today: ${m.late.map(r => `${esc(r.label)} (${L.clock(r.at)})`).join(', ')}</b></p></div>` : ''
  return `<h2>Medicines taken today</h2><p class="sub">Add each medicine when you take it, with the time.</p>${warn}
${ticks ? `<h3>From your reminders</h3>${ticks}` : ''}
${list.length ? `<h3>Added today</h3>${list.map((x, i) => `<div class="li"><div><b>${esc(x.n)}</b><div class="s">Taken at ${L.clock(x.t)}</div></div>${btn('unmed', 'Remove', 'txt', i)}</div>`).join('')}` : ''}
<form class="med-add" data-submit="med" novalidate><div class="two"><div><label class="f" for="medN">Medicine</label><input id="medN" list="medlist" maxlength="60" autocomplete="off" value="${esc(U.medN)}"></div><div><label class="f" for="medT">Time taken</label><input type="time" id="medT" value="${U.medT || nowHM()}"></div></div>
<datalist id="medlist">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button class="alt">Add medicine</button></form>`
}
// Phase 5: the gift order form.
function orderForm(g, coins) {
  if (!g) return ''
  const e = U.oe, o = U.o
  const f = (k, label, max, more = '') => `<label class="f" for="o-${k}">${label}</label><input id="o-${k}" maxlength="${max}" value="${esc(o[k] || '')}" ${e[k] ? `aria-invalid="true" aria-describedby="oe-${k}"` : ''} ${more}>${e[k] ? `<p class="err" id="oe-${k}">${e[k]}</p>` : ''}`
  return `${page('Where should we send it?', `Your ${esc(g.name.toLowerCase())} costs ${L.GIFT} of your ${coins} coins.`)}<div class="sec">
${card(`<div class="li gift-row"><span class="media sun">${GIFT_ART[g.id] || ''}</span><div><b>${esc(g.name)}</b><div class="s">${esc(g.about)}</div></div>${btn('giftBack', 'Change gift', 'txt')}</div>
<form data-submit="order" novalidate>${g.id === 'apparel' ? `<fieldset><legend>Size</legend><div class="chips">${['S', 'M', 'L', 'XL', 'XXL'].map(z => `<button type="button" data-a="size" data-v="${z}" aria-pressed="${o.size === z}">${z}</button>`).join('')}</div>${e.size ? `<p class="err">${e.size}</p>` : ''}</fieldset>` : ''}
${f('name', 'Full name', 80, 'autocomplete="name"')}${f('flat', 'Flat or house number', 80, 'autocomplete="address-line1"')}${f('loc', 'Locality', 120, 'autocomplete="address-line2"')}${f('dist', 'District', 80, 'autocomplete="address-level2"')}${f('pin', 'PIN code', 6, 'inputmode="numeric" autocomplete="postal-code"')}
<p class="s">We use this address only to send your gift. Only you and the Companion+ team can see it.</p>
${e.form ? `<p class="err" role="alert">${esc(e.form)}</p>` : ''}<button class="go wide" ${U.ordering ? 'disabled' : ''}>${U.ordering ? 'Placing your order…' : `Place order · ${L.GIFT} coins`}</button></form>`)}</div>`
}
// Chat bubbles. Replies are escaped, then **bold** and line breaks are kept.
const bubble = (r, t) => `<div class="bubble ${r}"><span class="vh">${r === 'user' ? 'You' : 'Your Companion'}: </span>${esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</div>`
// "Next: Dr Sarin · Mon 21 Dec, 10:00 am" for the Home tile, or '' when nothing is booked.
const shortDate = d => { const t = new Date(d + 'T12:00'); return `${t.toLocaleDateString('en-IN', { weekday: 'short' })} ${t.getDate()} ${t.toLocaleDateString('en-IN', { month: 'short' })}` }
const appts = () => L.splitAppts(S.appts.filter(a => C.DOCTORS[a.doc]))
const nextAppt = () => { const a = appts().soon[0]; return a ? `Next: ${C.DOCTORS[a.doc].name} · ${shortDate(a.d)}, ${L.clock(a.t)}` : '' }
const longDate = d => new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const initials = n => n.replace(/^Dr\s+/, '').slice(0, 2).toUpperCase()
const TINTS = ['mint', 'blush', 'sun', 'sky']
function doctor(d, i) {
  const p = U.pick.doc === i ? U.pick : {}, now = new Date(), today = L.today()
  const ahead = L.iso(new Date(now.getTime() + 60 * 864e5))
  const past = t => p.d === today && t <= `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return `<details class="doc" name="doc" ${U.pick.doc === i ? 'open' : ''}><summary><span class="avatar ${TINTS[i % 4]}" aria-hidden="true">${initials(d.name)}</span><span class="who"><b>${d.name}</b><small>${d.spec} · ${d.years} years</small></span></summary><div>
<p>${d.about}</p><dl class="facts"><dt>Languages</dt><dd>${d.langs}</dd><dt>Clinic</dt><dd>${d.place}</dd><dt>Fee</dt><dd>₹${d.fee}</dd><dt>Sees patients on</dt><dd>${d.days.map(x => L.WEEK[x].slice(0, 3)).join(', ')}</dd></dl>
${p.from ? `<div class="pane changing"><b>Changing your appointment</b> on ${shortDate(p.was.d)} at ${L.clock(p.was.t)}. Pick a new date or time, then book. ${btn('keep', 'Keep it as it is', 'txt')}</div>` : ''}
<label class="f" for="bd-${i}">Date</label><input type="date" id="bd-${i}" data-bd="${i}" min="${today}" max="${ahead}" value="${p.d || ''}">
<fieldset><legend>Time</legend><div class="chips">${C.SLOTS.map(t => `<button data-a="slot" data-v="${i}|${t}" aria-pressed="${p.t === t}" ${past(t) ? 'disabled' : ''}>${L.clock(t)}</button>`).join('')}</div></fieldset>
${p.err ? `<p class="err" role="alert">${esc(p.err)}</p>` : ''}<button class="go wide" data-a="book" data-v="${i}">${p.from ? 'Book the new time' : 'Book appointment'}</button></div></details>`
}
// Every gap, and every logged date with Remove. Moved here from Track in Phase 2.
function gapsAll() {
  const g = L.gaps(S.periods), hi = L.upper(S.ans)
  return `<h2>Days between periods</h2>${g.length ? g.slice(-8).reverse().map(x => `<div class="bar ${x.n < 21 || x.n > hi ? 'out' : ''}"><span>${L.nice(x.from).replace(/ \d{4}$/, '')}</span><i style="width:${Math.max(4, Math.min(100, x.n))}%"></i><b>${x.n} days</b></div>`).join('') + `<p class="s">Coral bars are outside 21 to ${hi} days. If you forgot to log a period, the gap will look too long.</p>` : '<p>Log two start dates to see your first gap. Old dates from memory or your calendar count too.</p>'}
${S.periods.length ? `<details><summary>Logged dates (${S.periods.length})</summary><div>${[...S.periods].reverse().map(p => `<div class="li"><div>${L.nice(p)}</div>${btn('unlog', 'Remove', 'txt', p)}</div>`).join('')}</div></details>` : ''}`
}
// A card that opens another site in a new tab: emoji picture, title, one line, and where it goes.
const PLAY = 'M8 5v14l11-7z', BAG = 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2'
const link = (x, where, glyph) => `<a class="pic out" href="${x.url}" target="_blank" rel="noopener noreferrer"><span class="media ${x.c}"><span class="big-emoji" aria-hidden="true">${x.e}</span></span><b>${x.t}</b><span>${x.k}</span><small class="go-out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph}"/></svg>${where}<span class="vh"> (opens in a new tab)</span></small></a>`
// The last 30 days as a small calendar of faces, Monday first.
function moodMonth() {
  const days = L.lastDays(30), lead = (L.weekday(days[0]) + 6) % 7, n = { good: 0, unsure: 0, bad: 0 }
  days.forEach(d => { const m = S.moods[d]; if (m) n[m]++ })
  const any = n.good + n.unsure + n.bad
  return `<h2>Your last month</h2><p class="sub">${any ? L.MOODS.filter(k => n[k]).map(k => `${C.MOOD[k].face} ${C.MOOD[k].label} ${count(n[k], 'day')}`).join(' · ') : 'Your moods will show here, one face a day.'}</p>
<div class="month" role="list" aria-label="Moods over the last 30 days">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<i class="wd" aria-hidden="true">${d}</i>`).join('')}${'<i aria-hidden="true"></i>'.repeat(lead)}${days.map(d => {
    const m = S.moods[d], label = new Date(d + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
    return `<span role="listitem" class="day ${m || 'none'} ${d === L.today() ? 'now' : ''}" aria-label="${label}: ${m ? C.MOOD[m].label : 'nothing saved'}"><span aria-hidden="true">${m ? C.MOOD[m].face : ''}</span><small aria-hidden="true">${+d.slice(8)}</small></span>`
  }).join('')}</div>`
}
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`
const hello = () => { const h = new Date().getHours(); return h < 4 || h >= 17 ? 'Good evening' : h < 12 ? 'Good morning' : 'Good afternoon' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dayText = d => d.length === 7 ? 'Every day' : [...d].sort().map(i => DAYS[i]).join(', ')
const dueToday = () => rems.filter(r => r.active && r.days.includes(new Date().getDay()))
const doses = () => dueToday().map(r => tick('d-' + r.id, 'took', r.id, (S.taken[L.today()] || []).includes(r.id), esc(r.label), L.clock(r.at))).join('')
const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone

/* ---------- screens ---------- */
const V = {
  loading: () => `<section class="hero full center">${plus()}<p>Opening Companion+…</p></section>`,
  setup: () => `<section class="hero full"><h1>Almost there</h1><p>This copy of Companion+ isn’t connected to its database yet. Follow SETUP.md.</p></section>`,
  error: () => `<section class="hero full center"><h1>Couldn’t connect</h1><p>Check your internet, then try again.</p>${btn('reload', 'Try again')}</section>`,
  login: () => `<section class="hero full login"><div class="above"><div class="top">${brand}</div>${SCENE.desk}</div><div class="middle"><h1 class="quote">“Health is a state of complete physical, mental and social well-being and not merely the absence of disease or infirmity.”</h1><p class="s">World Health Organization, Constitution</p></div><div class="below">
<p>Work out if your signs are worth a doctor’s visit, or what to do after a diagnosis. Nothing to buy.</p>
<div class="pair2">${btn('to', 'Sign Up', 'go', 'signup')}${btn('to', 'Already a User', 'alt', 'signin')}</div>
<button class="alt gmail" data-a="signin">Secure sign on with Gmail</button>${U.err && `<p role="alert"><b>${esc(U.err)}</b></p>`}
<p class="forgot">${btn('to', 'Forgot your Username?', 'txt', 'forgotUser')}${btn('to', 'Forgot your password?', 'txt', 'forgotPass')}</p>
<small>For adults aged 18 and over. This app gives information, not a diagnosis or medical advice. A doctor has not yet reviewed its wording.</small></div></section>`,
  signup: () => {
    const o = U.opts
    if (!o) return `${head('Sign Up')}<div class="sec">${card(U.fe.form ? `<p class="err">${esc(U.fe.form)}</p>${btn('to', 'Try again', 'go', 'signup')}` : '<p>Loading…</p>')}</div>`
    const picked = Array.from({ length: o.required }, (_, i) => String(U.f['q' + i] ?? ''))
    const qs = picked.map((c, i) => `<label class="f" for="q${i}">Question ${i + 1}</label><select id="q${i}" data-f ${U.fe['q' + i] ? 'aria-invalid="true"' : ''} aria-describedby="q${i}-err"><option value="">Choose a question</option>${o.questions.map(q => `<option value="${q.id}" ${String(q.id) === c ? 'selected' : ''} ${String(q.id) !== c && picked.includes(String(q.id)) ? 'disabled' : ''}>${esc(q.text)}</option>`).join('')}</select>${err('q' + i)}
${field('a' + i, 'Your answer', 'text', 'maxlength="60" autocomplete="off"')}`).join('')
    return `${head('Sign Up', 'Make a username and password. Your health entries stay private to you.')}<div class="sec"><form data-submit="createAccount" novalidate>
${card(`${field('su', 'Username', 'text', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}${rules('su', R.usernameRules(U.f.su))}
${field('se', 'Email', 'email', 'maxlength="254" autocomplete="email"')}<p class="s">Only used to find your username if you forget it. Your username can’t be your email or phone number.</p>`)}
${card(`${field('sp', 'Password', 'password', 'maxlength="20" autocomplete="new-password"')}${rules('sp', R.passwordRules(U.f.sp, U.f.su))}${field('sp2', 'Re-enter password', 'password', 'maxlength="20" autocomplete="new-password"')}`)}
${card(`<h2>Security questions</h2><p class="sub">Choose ${count(o.required, 'question')} and answer ${o.required === 1 ? 'it' : 'them'}. You’ll need ${o.required === 1 ? 'this answer' : 'these answers'} if you forget your username or password. Capital letters don’t matter.</p>${qs}`)}
${card(`<div class="li"><input type="checkbox" id="adult" data-f ${U.f.adult ? 'checked' : ''}><label for="adult">I am 18 or older</label></div>
<div class="li"><input type="checkbox" id="agree" data-f ${U.f.agree ? 'checked' : ''}><div><label for="agree">I agree to my username, email, usage times and health entries being stored, where the person running this app can access them</label><div class="s">Other users can’t see them. You can delete your account and entries at any time.</div></div></div>${err('consent')}
<button class="go wide" type="submit">Create account</button>${err('form')}`)}</form>
<p class="also s">Already a user? ${btn('to', 'Log in', 'txt', 'signin')}</p></div>`
  },
  signin: () => `${head('Log in', 'Welcome back. Usernames are case sensitive.')}<div class="sec"><form data-submit="login" novalidate>${card(`${field('lu', 'Username', 'text', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}
${field('lp', 'Password', 'password', 'maxlength="20" autocomplete="current-password"')}<button class="go wide" type="submit">Log in</button>${err('form')}`)}</form>
<p class="forgot">${btn('to', 'Forgot your Username?', 'txt', 'forgotUser')}${btn('to', 'Forgot your password?', 'txt', 'forgotPass')}</p><p class="also s">New here? ${btn('to', 'Sign Up', 'txt', 'signup')}</p></div>`,
  forgotUser: () => U.step === 'done'
    ? `<section class="hero full center found">${BIGTICK}<p>Your username is</p><h1 class="uname">${esc(U.got)}</h1>${btn('loginAs', 'Log in', 'go wide', U.got)}</section>`
    : `${head('Forgot your Username?', U.step === 'ask' ? 'Enter the email you signed up with.' : 'Answer the security questions you chose when you signed up.')}<div class="sec">${U.step === 'ask'
      ? `<form data-submit="findByEmail" novalidate>${card(`${field('fm', 'Email', 'email', 'maxlength="254" autocomplete="email"')}<button class="go wide" type="submit">Continue</button>${err('form')}`)}</form>`
      : answerForm('answerForUser')}</div>`,
  forgotPass: () => `${head(U.step === 'reset' ? 'Reset Password' : 'Forgot your password?', U.step === 'ask' ? 'Enter your username.' : U.step === 'answer' ? 'Answer the security questions you chose when you signed up.' : `Choose a new password for ${esc(U.f.fu)}.`)}<div class="sec">${U.step === 'ask'
    ? `<form data-submit="findByUsername" novalidate>${card(`${field('fu', 'Username', 'text', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}<button class="go wide" type="submit">Continue</button>${err('form')}`)}</form>`
    : U.step === 'answer' ? answerForm('answerForPassword')
    : `<form data-submit="savePassword" novalidate>${card(`${field('sp', 'New password', 'password', 'maxlength="20" autocomplete="new-password"')}${rules('sp', R.passwordRules(U.f.sp, U.f.fu))}${field('sp2', 'Re-enter password', 'password', 'maxlength="20" autocomplete="new-password"')}<button class="go wide" type="submit">Continue</button>${err('form')}`)}</form>`}</div>`,
  join: () => `<section class="hero"><div class="top">${brand}</div><h1>Before you start</h1><label class="f" for="name">What should we call you?</label><input id="name" maxlength="40" autocomplete="off" value="${esc(U.name)}"><p class="s">A nickname is fine. This is the name that appears in the usage report.</p></section>
<div class="sec"><section class="card">
<div class="li"><input type="checkbox" id="adult"><label for="adult">I am 18 or older</label></div>
<div class="li"><input type="checkbox" id="agree"><div><label for="agree">I agree to my name, email, usage times and health entries being stored, where the person running this app can access them</label><div class="s">Other users can’t see them. You can delete your account and entries at any time.</div></div></div>
<div class="row">${btn('join', 'Start')}${btn('cancelJoin', 'Cancel and remove my login', 'txt')}</div></section></div>`,
  path: () => `<header class="hero"><h1>Hello, ${esc(me.name)}</h1><p>Where are you right now?</p></header><div class="sec">${card(`<div class="pair">${pic('path', 'pre', media(SCENE.check, 'mint'), 'Something feels off', 'Periods, skin, hair or weight. Nobody has explained it yet.')}${pic('path', 'post', media(SCENE.visit, 'blush'), 'I’ve been told I have PCOS', 'I want to know what to do next.')}</div>`)}</div>`,
  tip: () => `<section class="tip full"><p>${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>${ART[U.tip.art]}<h1>${U.tip.title}</h1><p class="big">${U.tip.text}</p>
<button class="go wide" data-a="closeTip">${U.again ? 'Done' : 'Start my day'}</button>${U.tip.source ? `<small>Source: <a href="${U.tip.source[1]}" target="_blank" rel="noopener">${U.tip.source[0]}</a>. General advice. Follow your doctor’s if it differs.</small>` : ''}</section>`,

  // US1: the first page after login. Four big choices, each with its own icon.
  home: () => `<header class="hero"><h1>${hello()}, ${esc(me.name)}</h1><p>What would you like to do today?</p></header><div class="sec">${followUp()}${card(`<div class="hub">${HUB.map(([v, t, sub, icon, tint]) => `<button class="tile" data-a="${v === 'chat' ? 'chatFrom' : 'tab'}" data-v="${v}"><span class="disc ${tint}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg></span><b>${t}</b><span>${tileSub(v, sub)}</span></button>`).join('')}</div>`)}
${card(HELPLINE)}</div>`,

  // US2 to US4: pick a face, then get a reply that fits it.
  mood: () => {
    const m = U.mood, said = m && C.MOOD[m]
    return `${page('How are you feeling?', 'Tap the face that fits you best right now.')}<div class="sec">
${card(`<div class="faces" role="group" aria-label="Your mood">${L.MOODS.map(k => `<button class="face-btn ${k}" data-a="mood" data-v="${k}" aria-pressed="${m === k}"><span class="emoji" aria-hidden="true">${C.MOOD[k].face}</span>${C.MOOD[k].label}</button>`).join('')}</div>
<div class="li save"><input type="checkbox" id="moodSave" data-a="moodSave" ${S.moodSave ? 'checked' : ''}><div><label for="moodSave">Save my mood so I can see my last month</label><div class="s">Kept privately with your entries. Only you can see it. Untick to stop saving and delete saved moods.</div></div></div>`)}
${said ? card(`<p class="said" role="status"><span aria-hidden="true">${said.face}</span>${said.say}</p>${
  m === 'bad' ? (U.moodGo ? '' : `<div class="row">${btn('moodGo', 'Yes, continue')}${btn('tab', 'Not now', 'alt', 'home')}</div>`)
  : m === 'good' ? '' : `<div class="row">${btn('tab', 'Chat with Your Companion', 'go', 'chat')}</div>`}`, 'reply') : ''}
${m === 'bad' ? card(HELPLINE) : ''}
${m === 'bad' && U.moodGo ? card(`<h2>Something to make you smile</h2><p class="sub">Clean, light comedy. Each one opens YouTube in a new tab.</p><div class="grid">${C.VIDEOS.map(x => link(x, 'Watch on YouTube', PLAY)).join('')}</div>`) : ''}
${m === 'good' ? card(`<h2>Deals for a good day</h2><p class="sub">Each one opens Amazon.in in a new tab. Prices and offers are set by Amazon and change often. Companion+ earns nothing from these links.</p><div class="grid">${C.DEALS.map(x => link(x, 'See on Amazon', BAG)).join('')}</div>`) : ''}
${S.moodSave ? card(moodMonth()) : ''}</div>`
  },

  // US5: Your Companion. The conversation lives only in this page: it is never saved.
  chat: () => {
    const asked = U.chat.some(x => x.r === 'user'), last = U.chat.at(-1), stuck = !U.chatBusy && last?.r === 'user'
    return `${page('Your Companion', 'Talk about your physical health, your mental health or your periods.')}<div class="sec">
${card(U.crisis ? `<div class="alarm" role="alert"><p><b>If you might hurt yourself, please call Tele‑MANAS on <a href="tel:14416">14416</a> now, or 112 in an emergency.</b> You don’t have to go through this alone.</p></div>${HELPLINE}` : HELPLINE)}
${card(`<div class="msgs" role="log" aria-live="polite" aria-label="Conversation">${bubble('assistant', U.chatHello || C.CHAT_HELLO)}${U.chat.map(x => bubble(x.r, x.t)).join('')}${U.chatBusy ? '<div class="bubble assistant typing" aria-label="Your Companion is typing"><i></i><i></i><i></i></div>' : ''}</div>
${U.chatErr ? `<p class="err" role="alert">${esc(U.chatErr)}</p>${stuck && U.left !== 0 ? `<div class="row">${btn('retry', 'Try again', 'alt')}</div>` : ''}` : ''}
${asked ? '' : `<div class="chips starts">${C.CHAT_STARTS.map(t => `<button data-a="ask" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
<form data-submit="send" class="say-box" novalidate><label class="vh" for="msg">Your message</label><textarea id="msg" rows="2" maxlength="${MSG_MAX}" placeholder="Type your message" ${U.left === 0 ? 'disabled' : ''}>${esc(U.msg)}</textarea><button class="go" type="submit" ${U.chatBusy || U.left === 0 ? 'disabled' : ''}>Send</button></form>
<p class="s">${U.left != null ? `${count(U.left, 'message')} left today. ` : ''}Chats aren’t saved: they’re gone when you leave or refresh. Answers come from AI and can be wrong. They aren’t a diagnosis or medical advice.</p>`)}</div>`
  },

  // US6: sample doctors in an accordion, a date and a time, then a confirmation.
  doctors: () => {
    if (U.booked) {
      const a = S.appts.find(x => x.id === U.booked), d = a && C.DOCTORS[a.doc]
      if (d) return `<section class="hero full center found">${BIGTICK}<h1>${U.changed ? 'Appointment changed' : 'Appointment confirmed'}</h1><div class="card ticket"><dl>${[['Doctor', `${d.name}, ${d.spec}`], ['Date', longDate(a.d)], ['Time', L.clock(a.t)], ['Clinic', d.place], ['Fee', `₹${d.fee}, paid at the clinic`], ['Booking reference', a.id]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
<p class="s">This is a sample booking in a prototype. No doctor has been told about it.</p><div class="row center">${gcalLink(a, d, `${CAL_ICON}Add to Google Calendar`, 'alt cal-btn')}</div><div class="row center">${btn('booked', 'Done', 'go')}${btn('tab', 'Prepare questions for it', 'alt', 'visit')}</div></section>`
    }
    const { soon, past } = appts()
    const intro = card(`${media(SCENE.visit, 'sky banner')}<p class="note"><b>Let us help you connect with our registered doctors.</b></p>`)
    const mine = card(`<h2>Your appointments</h2>${soon.length ? soon.map(a => { const d = C.DOCTORS[a.doc]; return `<div class="li appt"><div><b>${d.name}</b> · ${d.spec}<div class="s">${longDate(a.d)}, ${L.clock(a.t)} · <span class="nowrap">Ref ${a.id}</span></div><div class="row">${btn('change', 'Change', 'txt', a.id)}${gcalLink(a, d, 'Add to Google Calendar', 'txt')}${btn('unbook', 'Cancel', 'txt', a.id)}</div></div></div>` }).join('') : '<p class="s">None booked yet. Open a doctor to book.</p>'}
${past.length ? `<details><summary>Past appointments (${past.length})</summary><div>${past.map(a => { const d = C.DOCTORS[a.doc]; return `<div class="li"><div><b>${d.name}</b> · ${d.spec}<div class="s">${longDate(a.d)}, ${L.clock(a.t)} · ${d.place}</div></div></div>` }).join('')}</div></details>` : ''}`)
    // With something booked, phones show the appointments before the doctor list.
    return `${page('Book an appointment', 'Choose a doctor, then pick a date and a time.')}<div class="sec docs"><div class="side">${soon.length ? mine + intro : intro + mine}</div>
${card(`<h2>Doctors</h2>${U.docFilter ? `<p class="sub">Showing gynaecologists and endocrinologists, the experts for periods and hormones. ${btn('docAll', 'Show all doctors', 'txt')}</p>` : `<p class="sub">${count(C.DOCTORS.length, 'doctor')}. Tap one to see details and book.</p>`}${C.DOCTORS.map((d, i) => !U.docFilter || C.CYCLE_DOCTORS.includes(d.spec) ? doctor(d, i) : '').join('')}`, 'list')}</div>`
  },

  // Phase 6: prescriptions kept on this device only.
  rx: () => {
    const docs = [...new Set(S.appts.filter(a => C.DOCTORS[a.doc]).map(a => C.DOCTORS[a.doc].name))]
    const add = !files.works() ? '<p>This browser can’t keep files. Try Chrome, Edge or Safari.</p>'
      : `<h2>Add a prescription</h2><p class="sub">A photo or PDF of the prescription from your last follow-up. JPG, PNG or PDF, up to 10 MB.</p>
<label class="f" for="rxf">Choose a file</label><input type="file" id="rxf" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf">
${U.rxNew ? `<p class="picked">${U.rxNew.kind === 'pdf' ? PDF_ICON : ''}<b>${esc(U.rxNew.name)}</b> · ${L.fileSize(U.rxNew.size)}</p>` : ''}
<label class="f" for="rxd">Doctor (optional)</label><input id="rxd" list="rxdocs" maxlength="60" autocomplete="off" value="${esc(U.rxd)}"><datalist id="rxdocs">${[...docs, ...C.DOCTORS.map(d => d.name).filter(n => !docs.includes(n))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
<label class="f" for="rxv">Date of the visit</label><input type="date" id="rxv" max="${L.today()}" value="${U.rxv || L.today()}">
${U.rxErr ? `<p class="err" role="alert">${esc(U.rxErr)}</p>` : ''}<div class="row">${btn('rxSave', 'Save on this phone')}</div>`
    const l = U.rx
    const list = l === undefined ? '<p class="s">Looking for your prescriptions…</p>'
      : l === null ? `<p class="err">This browser didn’t let us open your saved files.</p><div class="row">${btn('rxLoad', 'Try again', 'alt')}</div>`
      : !l.length ? '<p class="s">None saved yet. Add one above.</p>'
      : l.map(f => `<div class="li rxf">${f.kind === 'pdf' ? `<span class="thumb">${PDF_ICON}</span>` : `<img class="thumb" src="${rxUrls[f.id]}" alt="">`}<div><b>${esc(f.name)}</b><div class="s">${f.doctor ? esc(f.doctor) + ' · ' : ''}Visit on ${L.nice(f.visit)} · ${L.fileSize(f.size)}</div><div class="row">${btn('rxOpen', f.kind === 'pdf' ? 'Open PDF' : 'View', 'txt', f.id)}${btn('rxDel', 'Remove', 'txt', f.id)}</div></div></div>`).join('')
    const see = U.rxSee && l?.find(f => f.id === U.rxSee)
    return `${page('Your prescriptions', 'Keep the prescriptions from your follow-ups in one place.')}<div class="sec">
${card(`<p class="note">${LOCK}<span><b>Only on this phone.</b> Your prescriptions are kept in this browser and never uploaded to Companion+. They won’t show on your other devices, and clearing this browser’s data removes them.</span></p>`, 'local')}
${card(add)}${card(`<h2>Saved prescriptions</h2>${list}`)}</div>
${see ? `<div class="viewer" role="dialog" aria-modal="true" aria-label="${esc(see.name)}"><img src="${rxUrls[see.id]}" alt="Prescription: ${esc(see.name)}"><button class="go" data-a="rxClose">Close</button></div>` : ''}`
  },

  // Phase 5: coins, how to earn them, the gifts, ordering one and the orders.
  rewards: () => {
    const r = U.rw
    if (U.ordered) {
      const o = U.ordered, g = r?.items.find(x => x.id === o.item)
      return `<section class="hero full center found">${BIGTICK}<h1>Order placed</h1><p>Your ${esc(g?.name || 'gift')} will be sent to you.</p><div class="card ticket"><dl>${[['Gift', `${g?.name || o.item}${o.size ? `, size ${o.size}` : ''}`], ['Send to', `${o.name}, ${o.flat}, ${o.locality}, ${o.district} ${o.pin}`], ['Order reference', o.ref], ['Coins left', String(o.coins)]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
<div class="row center">${btn('orderDone', 'Done', 'go')}</div></section>`
    }
    const head = page('Rewards', 'Earn coins for looking after yourself, then choose a gift.')
    if (r === undefined) return `${head}<div class="sec">${card('<p class="s">Counting your coins…</p>')}</div>`
    if (r === null) return `${head}<div class="sec">${card(`<p class="err">Your rewards didn’t load. Check your internet.</p><div class="row">${btn('rwLoad', 'Try again', 'alt')}</div>`)}</div>`
    const c = r.coins, need = Math.max(0, L.GIFT - c)
    if (U.gift) return orderForm(r.items.find(x => x.id === U.gift), c)
    const ways = [['period', 'Log this month’s period', 'cycle', 'Log it'], ['three', 'Log your periods for the 3 months before this one', 'cycle', 'Log them'], ['appt', 'Book a doctor’s appointment', 'doctors', 'Book one']]
    return `${head}<div class="sec">
${card(`<div class="purse">${COIN}<p><b id="coins">${c}</b> ${c === 1 ? 'coin' : 'coins'}</p></div><div class="bar" role="progressbar" aria-label="Coins towards a gift" aria-valuemin="0" aria-valuemax="${L.GIFT}" aria-valuenow="${Math.min(c, L.GIFT)}"><i style="width:${Math.min(100, c / L.GIFT * 100)}%"></i></div><p class="sub">${need ? `${need} more coins to choose a gift.` : 'You have enough coins for a gift. Choose one below.'}</p>`, 'rw-top')}
${card(`<h2>Earn coins this month</h2><p class="sub">Each one gives ${L.REWARD} coins, once a month.</p>${ways.map(([k, t, v, go]) => { const done = r.earned.includes(k); return `<div class="li earn ${done ? 'got' : ''}"><span class="chip-coin" aria-hidden="true">${done ? '✓' : '+' + L.REWARD}</span><div><b>${t}</b><div class="s">${done ? 'Earned this month' : `${L.REWARD} coins`}</div></div>${done ? '' : btn('tab', go, 'txt', v)}</div>` }).join('')}`)}
${card(`<h2>Gifts</h2><p class="sub">Every gift costs ${L.GIFT} coins. We post it to your address.</p><div class="gifts">${r.items.map((g, i) => `<div class="gift ${g.available ? '' : 'off'}"><span class="media ${TINTS[i % 4]}">${GIFT_ART[g.id] || ''}</span><span class="tag ${g.available ? 'yes' : 'no'}">${g.available ? 'Available' : 'Unavailable'}</span><b>${esc(g.name)}</b><span class="s">${esc(g.about)}</span>${!g.available ? '<button class="alt" disabled>Back soon</button>' : c >= L.GIFT ? btn('gift', 'Choose', 'go', g.id) : `<button class="alt" disabled>${need} more coins</button>`}</div>`).join('')}</div>`)}
${r.orders.length ? card(`<h2>Your orders</h2>${r.orders.map(o => `<div class="li"><div><b>${esc(r.items.find(g => g.id === o.item)?.name || o.item)}${o.size ? `, size ${esc(o.size)}` : ''}</b><div class="s">${new Date(o.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · Ref ${esc(o.ref)} · ${esc(o.status)}</div></div></div>`).join('')}`) : ''}</div>`
  },

  cycle: () => {
    const last = S.periods.at(-1), d = last ? L.dayNum(L.today()) - L.dayNum(last) + 1 : 0, list = C.STEPS[S.path], due = doses()
    const hi = L.upper(S.ans), n = list.filter(x => S.done.includes(x[0])).length, g = L.gaps(S.periods).at(-1), tip = tipToday(), on = rems.filter(x => x.active).length, asks = S.qs.length + S.own.length
    const tools = {
      check: pic('tab', 'check', media(SCENE.check, 'sun', S.result ? badge('tick', 'Done') : badge('clock', '2 minutes')), S.result ? 'See my result' : 'Start the check', 'See if your signs are worth a visit'),
      visit: pic('tab', 'visit', media(SCENE.visit, 'blush', badge('list', asks ? count(asks, 'question') : 'No questions yet')), 'Prepare a visit', 'Questions and a summary to show'),
      explain: pic('tab', 'explain', media(SCENE.explain, 'mint', badge('list', count(C.MEDS.length, 'medicine'))), 'Look up a medicine', 'What it’s for and what to watch'),
      remind: pic('tab', 'remind', media(SCENE.remind, 'sky', badge('clock', on ? count(on, 'reminder') : 'None set')), 'Set a reminder', 'For the medicines you take'),
    }
    const late = S.ans.horm === 'Yes' ? 0 : L.lateBy(S.periods, (L.cycleStats(S.periods, hi).avg) || hi)
    return `${page('Track your cycle')}<div class="sec">
${late ? card(`<div class="expert" role="alert"><p><b>${C.CYCLE.late(late)}</b></p>${btn('bookFor', 'Book a doctor', 'go')}</div>`) : ''}
${card(`<h2>Your cycle today</h2><p class="sub">${S.ans.horm === 'Yes' ? 'Hormonal contraception, pregnancy or breastfeeding changes your cycle, so the day count may not mean much now.' : d > 91 ? 'It has been more than 90 days. Book a doctor’s visit, and take a pregnancy test if that’s possible.' : `The next period usually starts between day 21 and day ${hi}.`}</p>
${rail('r-today', [
  pic('jump', 'cal', media(board(d, hi), 'mint', d ? badge('cal', 'Day ' + d) : ''), d ? `Day ${d} of this cycle` : 'No period logged yet', '', d ? `Started ${L.nice(last)}` : 'Log your last period to start the count', `${d ? '<i class="k-now">Today</i>' : ''}${d > 1 ? '<i class="k-past">So far</i>' : ''}<i class="k-next">Usual start</i>`),
  pic('openTip', '', media(ART[tip.art], 'sun'), tip.title, 'Today’s tip', tip.source ? `Source: ${tip.source[0]}` : ''),
  pic('jump', 'gapsCard', media(SCENE.track, 'blush', g ? badge('cal', count(g.n, 'day')) : ''), 'Days between periods', g ? 'Your latest gap' : 'Log two dates to see your first gap', `${count(S.periods.length, 'date')} logged`),
], 'big')}`)}
${card(`<h2>Log your period</h2><p class="sub">Tap the first day of each period. Tap it again to undo.</p>${calendar()}
<details><summary>Log an older date</summary><div><label class="f" for="pd">First day of a period</label><input type="date" id="pd" max="${L.today()}"><div class="row">${btn('log', 'Save date', 'alt')}</div></div></details>`)}
${card(fourMonths())}
<section class="card" id="gapsCard">${gapsAll()}</section>
${card(medsCard(due), 'meds')}
${card(`<h2>${S.path === 'post' ? 'Make sense of your treatment' : 'Get ready to ask for help'}</h2><p class="sub">Pick what would help you most right now.</p>${rail('r-tools', (S.path === 'post' ? ['explain', 'visit', 'remind', 'check'] : ['check', 'visit', 'explain', 'remind']).map(k => tools[k]))}`)}
${card(`<h2>${S.path === 'post' ? 'What to do after a diagnosis' : 'What to do before a diagnosis'}</h2><p class="sub">${n} of ${list.length} done. Go in any order.</p><div class="steps" aria-hidden="true">${list.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
${list.map(([k, t, w]) => tick('st-' + k, 'step', k, S.done.includes(k), t, w)).join('')}`)}
${card(HELPLINE)}</div>`
  },

  check: () => {
    if (S.result) {
      const r = L.judge(S.ans), ul = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`
      return `${page(r.title, r.act.length ? '' : r.lead)}<div class="sec">
${card(`${media(SCENE.visit, 'blush banner')}${r.act.length ? `<div class="alarm">${r.act.map(x => `<p>${x}</p>`).join('')}</div><p>${r.lead}</p>` : ''}<div class="row">${btn('tab', 'Prepare a visit', 'go', 'visit')}${btn('edit', 'Change answers', 'alt')}</div><p class="s">Your answers are added to your visit summary.</p>`)}
${r.why.length ? card(`<h2>Why</h2>${ul(r.why)}`) : ''}${r.notes.length ? card(`<h2>Good to know</h2>${ul(r.notes)}`) : ''}</div>`
    }
    const need = L.needed(S.ans)
    return `${page('Is it worth asking a doctor?', 'It can’t diagnose PCOS, but it can tell you if your signs deserve a visit.')}<div class="sec">
${card(media(SCENE.check, 'sun banner', badge('clock', '2 minutes')))}
${C.QUESTIONS.filter(q => need.includes(q[0])).map(([k, t, o]) => `<fieldset class="card" id="f-${k}"><legend>${t}</legend>${chips('ans:' + k, o, [S.ans[k]])}</fieldset>`).join('')}
<fieldset class="card"><legend>Have you noticed any of these? Pick all that apply.</legend>${chips('multi:signs', C.SIGNS, S.ans.signs)}</fieldset>
<fieldset class="card"><legend>Is any of this happening now?</legend>${chips('multi:red', C.RED, S.ans.red)}</fieldset>${card(btn('result', 'See my result'))}</div>`
  },

  explain: () => `${page('What did they mean?')}<div class="sec">${card(`${media(SCENE.explain, 'mint banner', badge('list', count(C.MEDS.length, 'medicine')), badge('list', count(C.WORDS.length, 'diagnosis word')))}<label class="f" for="find">Type a word, or your whole prescription</label><textarea id="find" rows="2" placeholder="For example: Glycomet 500, Deviry 10">${esc(U.find)}</textarea>`)}<div class="sec" id="hits">${hits()}</div></div>`,

  visit: () => {
    const list = C.ASK[S.path]
    return `${page('Walk in prepared')}<div class="sec"><section class="card">${media(SCENE.visit, 'blush banner', badge('list', `${S.qs.length + S.own.length} to ask`))}
<h2>Questions to ask</h2><p class="sub">Tick your questions. Ask the most important one first.</p>${list.map((q, i) => tick('q' + i, 'q', q, S.qs.includes(q), q)).join('')}
${S.own.map((q, i) => `<div class="li"><div>${esc(q)}</div>${btn('unown', 'Remove', 'txt', i)}</div>`).join('')}
<label class="f" for="draft">Add your own</label><input id="draft" value="${esc(U.draft)}" maxlength="300"><div class="row">${btn('own', 'Add question', 'alt')}</div></section><section class="card">
<h2>Your summary</h2><p class="sub">Show this at the visit, or copy it into a message.</p><div class="pane" id="sum">${esc(L.summary(S, [...list.filter(q => S.qs.includes(q)), ...S.own], rems.filter(r => r.active).map(r => r.label)))}</div>${btn('copy', 'Copy summary')}</section><section class="card">
<h2>If you feel brushed off</h2><p>You can say: “Please note in my file that I asked for this and why it isn’t needed.” You can also ask for a second opinion.</p>
<div class="row">${btn('tab', 'Replies to things doctors say', 'alt', 'explain')}</div></section></div>`
  },

  track: () => {
    return `${page('Your periods and signs')}<div class="sec"><section class="card">${media(SCENE.track, 'blush banner', badge('cal', `${count(S.periods.length, 'date')} logged`))}<h2>Periods</h2><p class="sub">Log your periods and see the gaps between them on Track your cycle.</p><div class="row">${btn('tab', 'Log a period', 'go', 'cycle')}</div></section><section class="card">
<h2>How is today?</h2><p class="sub">Pick any signs you notice. They’re saved with today’s date.</p>${chips('sym', C.SYMPTOMS, U.sym)}<label class="f" for="note">Note (optional)</label><input id="note" value="${esc(U.note)}" maxlength="300"><div class="row">${btn('saveNote', 'Save for today')}</div>
${S.notes.map((n, i) => [n, i]).reverse().slice(0, 30).map(([n, i]) => `<div class="li"><div><b>${L.nice(n.d)}</b><br>${esc([...n.s, n.t].filter(Boolean).join(', '))}</div>${btn('unnote', 'Remove', 'txt', i)}</div>`).join('')}</section></div>`
  },

  remind: () => `${page('Never wonder if you took it')}<div class="sec"><section class="card">${media(SCENE.remind, 'sky banner', badge('clock', count(rems.filter(x => x.active).length, 'reminder')))}${
    push ? `<p>Notifications are on for this phone.</p>${btn('pushOff', 'Turn off', 'alt')}`
    : ios && !installed ? '<p><b>To get notifications on iPhone:</b> in Safari, tap Share, then “Add to Home Screen”. Open Companion+ from its new icon and come back here.</p>'
    : api.pushSupported() ? `<p>Get an alert even when the app is closed.</p>${btn('pushOn', 'Turn on notifications')}`
    : '<p>This browser can’t show notifications. Your medicines will still be listed here and on Home.</p>'}</section>
${doses() ? card(`<h2>Today</h2><p class="sub">Tick each one when you’ve taken it.</p>${doses()}`) : ''}${rems.length ? card(`<h2>Your reminders</h2><p class="sub">Pause one for a while, or remove it for good.</p>${rail('r-rems', rems.map(x => `<div class="pic">${media(SCENE.bottle, x.active ? 'sky' : 'off', badge('clock', L.clock(x.at)), badge('cal', dayText(x.days)))}<b>${esc(x.label)}</b>${x.active ? '' : '<span>Paused</span>'}<div class="row">${btn('pauseRem', x.active ? 'Pause' : 'Resume', 'txt', x.id)}${btn('dropRem', 'Remove', 'txt', x.id)}</div></div>`))}`) : ''}<section class="card">
<h2>Add a reminder</h2><label class="f" for="rl">Medicine</label><input id="rl" maxlength="60" autocomplete="off" value="${esc(U.rl)}"><label class="f" for="rt">Time</label><input id="rt" type="time" value="${esc(U.rt)}">
<fieldset><legend>Days</legend>${chips('rd', DAYS.map((d, i) => [i, d]), U.rd)}</fieldset>
<div class="li"><input type="checkbox" id="rn" data-a="rn" ${U.rn ? 'checked' : ''}><div><label for="rn">Show the medicine’s name in the alert</label><div class="s">Off means the alert only says “Your reminder for ${L.clock(U.rt || '21:00')}”. Others may see your lock screen.</div></div></div>
<div class="row">${btn('addRem', 'Save reminder')}</div>
<p class="s">Alerts can arrive late or be missed, for example with no internet or battery saver on. Don’t rely on them alone for important medicines. If you miss a dose, check the leaflet or ask a pharmacist before taking extra.</p></section></div>`,

  account: () => `${page(esc(me.name))}<div class="sec"><section class="card">${media(SCENE.account, 'mint banner')}
${me.username ? `<p>You log in with the username <b>${esc(me.username)}</b>. Usernames can’t be changed.</p>` : `<label class="f" for="newName">Change your name</label><input id="newName" maxlength="40" value="${esc(me.name)}"><div class="row">${btn('rename', 'Save name', 'alt')}</div>`}
</section><section class="card">
<h2>Where you are</h2><div class="row">${btn('path', S.path === 'post' ? 'I’m not diagnosed yet' : 'I’ve now been diagnosed', 'alt', S.path === 'post' ? 'pre' : 'post')}</div>
</section><section class="card"><div class="row">${btn('signout', 'Log out', 'alt')}</div></section><section class="card">
<details><summary>Where this information comes from</summary><div class="s"><ul><li><a href="${C.URLS.guide}">2023 International PCOS Guideline</a></li><li><a href="${C.URLS.who}">World Health Organization fact sheet</a></li><li><a href="${C.URLS.nin}">Dietary Guidelines for Indians 2024, ICMR-NIN</a></li><li><a href="${C.URLS.pill}">NHS</a> and <a href="https://medlineplus.gov/druginformation.html">MedlinePlus</a> medicine pages</li><li><a href="${C.URLS.rename}">The 2026 name change, The Lancet</a></li><li><a href="${C.URLS.fertility}">Review of fertility after contraception</a></li></ul>This is a prototype. A doctor has not yet reviewed the wording.</div></details>
<details><summary>Delete my account</summary><div><p>This erases your name, email, health entries and reminders for good. Your visit times stay in the report as “Deleted user”, under a number only.</p><label class="f" for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><div class="row">${btn('wipe', 'Delete my account', 'go danger')}</div></div></details></section></div>`,
}

function hits() {
  const is = L.matcher(U.find), q = U.find.trim()
  const m = C.MEDS.filter(x => is(`${x.n} ${x.b} ${x.k}`)), s = C.SAID.filter(x => is(x[0])), w = C.WORDS.filter(x => is(x[0] + ' ' + x[2]))
  const o = q && m.length + s.length + w.length < 3 ? ' open' : ''
  return (m.length ? card(`<h2>Medicines</h2><p class="s">Match the ingredient printed on your strip, as brands can change. This explains the medicine. It doesn’t tell you to start, stop or change it.</p>${m.map(x => `<details${o}><summary>${x.n}<small>Such as ${x.b}</small></summary><div><dl>${[['What it’s for', x.f], ['Common effects', x.c], ['Tell the doctor first about', x.t], ['Get urgent help for', x.u], ['Before you stop, and other cautions', x.s]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="s"><a href="${x.l}" target="_blank" rel="noopener">Read the source</a></p></div></details>`).join('')}`) : '')
    + (s.length ? card(`<h2>Things people say</h2>${s.map(x => `<details${o}><summary>${x[0]}</summary><div><p>${x[1]}</p><div class="pane"><b>You could ask:</b> ${x[2]}</div>${btn('addsaid', S.own.includes(x[2]) ? 'Added to your visit' : 'Add to my visit', 'alt', x[2])}</div></details>`).join('')}`) : '')
    + (w.length ? card(`<h2>Diagnosis words</h2>${w.map(x => `<details${o}><summary>${x[0]}</summary><div>${x[1]}</div></details>`).join('')}`) : '')
    || card('<h2>No match</h2><p>Check the spelling against the strip, or type the ingredient name. If it isn’t here, ask your pharmacist what it is for, or add it to your visit questions.</p>')
}

const TABS = { home: ['Home', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'], track: ['Track', 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4'], explain: ['Explain', 'M4 4h16v13H10l-5 4v-4H4zM8 9h8M8 12h5'], remind: ['Remind', 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 22h4'], account: ['Account'] }
// Reached from cards on Home, so Home stays lit in the menu.
const UNDER = { cycle: 'home', check: 'home', visit: 'home', mood: 'home', chat: 'home', doctors: 'home', rx: 'home', rewards: 'home' }
let shown = ''
// The carousel plays on every opening, except the report, a tapped reminder, and the trip back from Google.
// A return from Google carries a code (or an error) in the address, even if this tab's note was lost.
const query = new URLSearchParams(location.search), fromGoogle = query.has('code') || query.has('error') || /[#&](access_token|error)=/.test(location.hash)
let opening = !/^\/admin\/?$/.test(location.pathname) && query.get('open') !== 'remind' && !sessionStorage.getItem('signing-in') && !fromGoogle
sessionStorage.removeItem('signing-in')
function draw(reset) {
  if (opening) return
  const t = U.view !== 'app' ? U.view : !S.path ? 'path' : U.tip ? 'tip' : U.tab
  const m = $('#main'), y = m.scrollTop, f = document.activeElement, id = f?.id, da = f?.dataset?.a, dv = f?.dataset?.v
  const open = [...m.querySelectorAll('details[open]>summary')].map(x => x.textContent)
  const slid = [...m.querySelectorAll('.rail')].map(x => [x.id, x.scrollLeft])
  m.classList.toggle('enter', shown !== t)
  m.innerHTML = V[t]()
  const nav = $('#nav'), tabs = !!(TABS[t] || UNDER[t])
  nav.hidden = !tabs
  nav.innerHTML = tabs ? Object.entries(TABS).map(([k, [n, p]]) => `<button data-a="tab" data-v="${k}" ${k === t ? 'aria-current="page"' : k === UNDER[t] ? 'aria-current="true"' : ''}><span${p ? '' : ' class="face" aria-hidden="true"'}>${p ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>` : esc([...me.name][0].toUpperCase())}</span>${n}</button>`).join('') : ''
  if (reset || shown !== t) { m.scrollTop = 0; m.focus({ preventScroll: true }) }
  else {
    m.querySelectorAll('details').forEach(d => { if (open.includes(d.firstElementChild.textContent)) d.open = true })
    slid.forEach(([k, x]) => { const e = document.getElementById(k); if (e) e.scrollLeft = x })
    m.scrollTop = y
    const e = (id && document.getElementById(id)) || (da && [...app.querySelectorAll('[data-a]')].find(b => b.dataset.a === da && b.dataset.v === dv))
    e?.focus({ preventScroll: true })
  }
  shown = t
}

/* ---------- actions ---------- */
let undo = null, tm
function toast(t, u) {
  undo = u || null
  const b = $('#toast')
  b.innerHTML = `<span>${esc(t)}</span>${u ? '<button data-a="undo">Undo</button>' : ''}`
  b.hidden = false; clearTimeout(tm); tm = setTimeout(() => b.hidden = true, u ? 2000 : 4500) // Saved and Removed, with Undo, go after 2 seconds
}
// Undo restores a whole snapshot, so it must not outlive the next change or screen.
const hideToast = () => { undo = null; $('#toast').hidden = true }
const change = (fn, msg) => { const old = JSON.stringify(S); hideToast(); fn(); save(); draw(); if (msg) toast(msg, () => { S = L.clean(JSON.parse(old)); save(); draw() }) }
const flip = (a, v) => { const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1) }
const fail = () => toast('That didn’t save. Check your internet and try again.')
async function remote(fn) { try { await fn(); rems = await api.reminders(); draw(); return true } catch { fail(); return false } }
function addPeriod(d) {
  if (!d) return toast('Pick a date first.')
  if (d > L.today()) return toast('That date is in the future.')
  if (S.periods.includes(d)) return toast('That date is already logged.')
  const near = S.periods.some(p => Math.abs(L.dayNum(p) - L.dayNum(d)) < 10)
  change(() => { S.periods.push(d); S.periods.sort() }, near ? 'Saved. It’s within 10 days of another start. Log only the first day.' : `Saved ${L.nice(d)}.`)
  earn()
}
// Phase 5: coins. The page asks only for activities done and not yet rewarded this month; the
// database checks them again in the saved entries, so the change is saved first.
async function loadRewards() { try { U.rw = await api.rewards() } catch { if (!U.rw) U.rw = null } }
async function saved() { clearTimeout(timer); while (saving) await new Promise(r => setTimeout(r, 50)); if (dirty) await flush() }
const WHY = { period: 'for logging this month’s period', three: 'for logging 3 months of periods', appt: 'for booking an appointment' }
async function earn() {
  if (!U.rw) return
  const due = L.rewardKinds(S).filter(k => !U.rw.earned.includes(k))
  if (!due.length) return
  await saved()
  const got = []
  for (const k of due) { try { const r = await api.claim(k); U.rw.coins = r.coins; if (r.awarded) { got.push(k); U.rw.earned.push(k) } } catch { /* tried again after the next activity */ } }
  if (got.length) celebrate(got)
}
// Balloons rise and burst into flairs while a coin flips. Still, for anyone who asks for less motion.
function celebrate(got) {
  document.querySelector('.party')?.remove()
  const el = document.createElement('div'), n = got.length * L.REWARD
  el.className = 'party'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'party-h')
  const balloons = Array.from({ length: 6 }, (_, i) => `<span class="balloon b${i % 5}" style="--x:${10 + i * 16}%;--d:${(i % 3) * 0.12}s"></span>`).join('')
  const flairs = Array.from({ length: 42 }, (_, i) => { const a = i / 42 * Math.PI * 2, r = 90 + (i * 53) % 120; return `<i class="flair f${i % 5}" style="--x:${10 + (i % 6) * 16}%;--tx:${Math.round(Math.cos(a) * r)}px;--ty:${Math.round(Math.sin(a) * r)}px;--r:${(i * 67) % 360}deg"></i>` }).join('')
  el.innerHTML = `<div class="party-sky" aria-hidden="true">${balloons}${flairs}</div><div class="party-card"><div class="flip" aria-hidden="true">${COIN}</div>
<h2 id="party-h">Congratulations, you have received a prize!</h2><p>${n} coins ${got.map(k => WHY[k]).join(' and ')}. You now have ${count(U.rw.coins, 'coin')}.</p>
<div class="row center"><button class="go" data-a="partyGo">See my rewards</button><button class="alt" data-a="partyClose">Close</button></div></div>`
  document.body.append(el); el.querySelector('.go').focus()
  if (U.tab === 'home') draw()
}
// Phase 6: the prescriptions saved in this browser, with a link for each to show it.
async function loadRx() {
  if (!files.works()) { U.rx = []; return }
  try {
    const l = await files.list(user.id)
    Object.values(rxUrls).forEach(u => URL.revokeObjectURL(u))
    rxUrls = Object.fromEntries(l.map(f => [f.id, URL.createObjectURL(f.blob)])); U.rx = l
  } catch { U.rx = null }
  if (U.view === 'app' && ['rx', 'home'].includes(U.tab)) draw()
}
const tipToday = () => C.TIPS[L.tipIndex(L.today(), C.TIPS.length)]
function maybeTip() {
  if (U.view === 'app' && S.path && S.seen !== L.today()) { U.tip = tipToday(); S.seen = L.today(); save(); draw(true) }
}

const openTab = v => {
  hideToast(); U.tip = null; U.again = false; U.tab = v; U.booked = null; U.docFilter = ''; if (v === 'cycle') U.cal = ''
  U.gift = ''; U.oe = {}; U.ordered = null; U.rxSee = ''; U.rxErr = ''
  if (v === 'rewards') loadRewards().then(() => U.tab === 'rewards' && draw())
  if (v === 'rx') loadRx()
  if (v === 'mood') { U.mood = ''; U.moodGo = false }
  draw(true)
  if (v === 'chat') { const m = $('#main'); m.scrollTop = m.scrollHeight }
}

/* ---------- sign-up and log-in ---------- */
// Shows errors under their boxes and moves to the first one. Returns true when there were any.
function showErrors(fe) {
  U.fe = fe
  const first = Object.keys(fe)[0]
  if (!first) return false
  draw()
  const box = document.getElementById(first) || document.getElementById(first + '-err')
  box?.focus?.(); box?.scrollIntoView?.({ block: 'center' })
  return true
}
function setErr(id, msg) {
  if (msg) U.fe[id] = msg; else delete U.fe[id]
  const e = document.getElementById(id + '-err'), i = document.getElementById(id)
  if (e) { e.textContent = msg || ''; e.hidden = !msg }
  i?.toggleAttribute('aria-invalid', !!msg)
}
// Runs a request with the button greyed out. A failure to reach the server gets the network message.
async function busy(fn) {
  const b = $('#main form button[type=submit]')
  if (b?.disabled) return
  if (b) { b.disabled = true; b.dataset.t = b.textContent; b.textContent = 'Please wait…' }
  try { await fn() } catch (e) { console.error(e); showErrors({ form: NET }) }
  const b2 = $('#main form button[type=submit]')
  if (b2?.disabled) { b2.disabled = false; b2.textContent = b2.dataset.t }
}
async function findQuestions(kind, id, v, empty, unknown) {
  if (!v) return showErrors({ [id]: empty })
  await busy(async () => {
    const r = await api.questionsFor(kind, v)
    if (r.error === 'locked') return showErrors({ form: lockText(r.minutes) })
    if (r.error) return showErrors({ [id]: unknown })
    U.found = r.questions; U.step = 'answer'; U.fe = {}; draw(true); $('#main input')?.focus()
  })
}
async function checkAnswers(kind, v, then) {
  const fe = {}, given = {}
  for (const q of U.found) { const a = U.f['fa' + q.id]; if (!a?.trim()) fe['fa' + q.id] = 'Answer can not be empty'; given[q.id] = a ?? '' }
  if (showErrors(fe)) return
  await busy(async () => {
    const r = await api.answer(kind, v, given)
    if (r.error === 'locked') return showErrors({ form: lockText(r.minutes) })
    if (r.error === 'unknown') { U.step = 'ask'; return showErrors({ form: 'We couldn’t find that account any more. Please start again.' }) }
    if (r.error) return showErrors({ form: leftText('One or more answers are wrong.', r.left) })
    U.fe = {}; then(r); draw(true)
  })
}
// After a sign-up or log-in: forget what was typed, then open the app.
async function signedIn() {
  U.f = {}; U.fe = {}; U.show = {}
  user = await api.user()
  await enter()
}
// Keeps the guideline ticks and the password errors up to date while typing.
function live(id) {
  const f = U.f, name = U.view === 'signup' ? f.su : f.fu
  if (id === 'su') { $('#su-rules').innerHTML = ruleItems(R.usernameRules(f.su)); setErr('su') }
  if (['su', 'sp'].includes(id) && $('#sp-rules')) $('#sp-rules').innerHTML = ruleItems(R.passwordRules(f.sp, name))
  if (id === 'sp' && f.sp) setErr('sp')
  if (['sp', 'sp2'].includes(id) && f.sp2) setErr('sp2', f.sp2 === f.sp || (id === 'sp2' && (f.sp ?? '').startsWith(f.sp2)) ? '' : MISMATCH)
  if (/^(se|lu|lp|fm|fu|fa\d+|a\d+)$/.test(id) && f[id]) setErr(id)
  if (['adult', 'agree'].includes(id) && f.adult && f.agree) setErr('consent')
}
// Leaving a password box empty, or with a different password, says so straight away.
function left(id) {
  const f = U.f
  if (['sp', 'sp2'].includes(id) && !f[id]) setErr(id, EMPTY)
  else if (id === 'sp2' && f.sp2 !== f.sp) setErr('sp2', MISMATCH)
  if (id === 'su' && R.passes(R.usernameRules(f.su))) {
    const u = f.su
    api.usernameFree(u).then(free => { if (!free && U.f.su === u) setErr('su', 'This username is already taken. Please choose another.') }, () => {})
  }
}

// Sends the conversation and shows the reply, or says why there isn't one.
async function talk() {
  U.chatBusy = true; U.chatErr = ''; drawChat()
  try {
    const r = await api.chat(U.chat.slice(-12).map(x => ({ role: x.r, content: x.t })).filter((x, i, a) => a.findIndex(y => y.role === 'user') <= i))
    if (r.error === 'limit') { U.left = 0; U.chatErr = 'You’ve used today’s messages. Please come back tomorrow. If you need help now, call Tele‑MANAS on 14416.' }
    else if (r.error) U.chatErr = 'Your Companion couldn’t answer that. Please try again in a moment.'
    else { U.chat.push({ r: 'assistant', t: r.reply }); U.left = r.left }
  } catch (e) { console.error(e); U.chatErr = NET }
  U.chatBusy = false; drawChat()
}
// Redraws the chat and keeps the newest message in view.
function drawChat() {
  if (U.view !== 'app' || U.tab !== 'chat' || U.tip) return
  draw(); const m = $('#main'); m.scrollTop = m.scrollHeight
}

const A = {
  undo() { const u = undo; undo = null; $('#toast').hidden = true; u?.() },
  reload() { location.reload() },
  // Moves between the login page and the pages it opens. Leaving a page forgets what was typed on it.
  async to(v) {
    if (user) return
    Object.assign(U, { err: '', f: {}, fe: {}, show: {}, step: 'ask', found: null, token: '', got: '', view: v }); hideToast(); draw(true)
    if (v === 'signup' && !U.opts) {
      try { U.opts = await api.options() } catch { U.fe.form = NET }
      if (U.view === 'signup') draw(true)
    }
  },
  goBack() {
    if (U.view === 'forgotUser' && U.step === 'answer') { U.step = 'ask'; U.fe = {}; return draw(true) }
    if (U.view === 'forgotPass' && U.step !== 'ask') { U.step = 'ask'; U.fe = {}; U.token = ''; delete U.f.sp; delete U.f.sp2; return draw(true) }
    A.to('login')
  },
  peek(id) {
    const i = document.getElementById(id), b = $(`.peek[data-v="${id}"]`), on = !U.show[id]
    U.show[id] = on; i.type = on ? 'text' : 'password'
    b.outerHTML = peek(id); $(`.peek[data-v="${id}"]`).focus()
  },
  loginAs(name) { A.to('signin'); U.f.lu = name; draw(true); $('#lp')?.focus() },
  async createAccount() {
    const f = U.f, o = U.opts, fe = {}
    if (!f.su) fe.su = 'Username can not be empty'
    else if (!R.passes(R.usernameRules(f.su))) fe.su = 'This username doesn’t meet the guidelines below.'
    if (!f.se?.trim()) fe.se = 'Email can not be empty'
    else if (!R.emailOk(f.se)) fe.se = 'Enter a valid email address, like name@example.com.'
    if (!f.sp) fe.sp = EMPTY
    else if (!R.passes(R.passwordRules(f.sp, f.su))) fe.sp = 'This password doesn’t meet the guidelines below.'
    if (!f.sp2) fe.sp2 = EMPTY
    else if (f.sp2 !== f.sp) fe.sp2 = MISMATCH
    const answers = {}
    for (let i = 0; i < o.required; i++) {
      const q = f['q' + i]
      if (!q) fe['q' + i] = 'Choose a question.'
      else if (q in answers) fe['q' + i] = 'Choose a different question for each one.'
      if (!R.answerOk(f['a' + i])) fe['a' + i] = f['a' + i]?.trim() ? 'Keep the answer to 60 characters.' : 'Answer can not be empty'
      if (q) answers[q] = f['a' + i] ?? ''
    }
    if (!f.adult || !f.agree) fe.consent = 'Please tick both boxes to continue.'
    if (showErrors(fe)) return
    await busy(async () => {
      const r = await api.signUp({ username: f.su, email: f.se.trim(), password: f.sp, answers, adult: true, agree: true })
      if (r.error === 'username_taken') return showErrors({ su: 'This username is already taken. Please choose another.' })
      if (r.error === 'email_taken') return showErrors({ se: 'Another account already uses this email. Try “Forgot your Username?” on the login page.' })
      if (r.error) return showErrors({ form: 'Something in the form isn’t right. Please check it and try again.' })
      await signedIn()
    })
  },
  async login() {
    const f = U.f, fe = {}
    if (!f.lu) fe.lu = 'Username can not be empty'
    if (!f.lp) fe.lp = EMPTY
    if (showErrors(fe)) return
    await busy(async () => {
      const r = await api.logIn(f.lu, f.lp)
      if (r.error === 'locked') return showErrors({ form: lockText(r.minutes) })
      if (r.error) return showErrors({ form: leftText('Wrong username or password.', r.left) })
      await signedIn()
    })
  },
  findByEmail() { return findQuestions('email', 'fm', U.f.fm?.trim(), 'Email can not be empty', 'No account uses this email.') },
  findByUsername() { return findQuestions('username', 'fu', U.f.fu, 'Username can not be empty', 'No account has this username. Usernames are case sensitive.') },
  answerForUser() { return checkAnswers('email', U.f.fm.trim(), r => { U.got = r.username; U.step = 'done' }) },
  answerForPassword() { return checkAnswers('username', U.f.fu, r => { U.token = r.token; U.step = 'reset' }) },
  async savePassword() {
    const f = U.f, fe = {}
    if (!f.sp) fe.sp = EMPTY
    else if (!R.passes(R.passwordRules(f.sp, f.fu))) fe.sp = 'This password doesn’t meet the guidelines below.'
    if (!f.sp2) fe.sp2 = EMPTY
    else if (f.sp2 !== f.sp) fe.sp2 = MISMATCH
    if (showErrors(fe)) return
    await busy(async () => {
      const r = await api.resetPassword(f.fu, U.token, f.sp)
      if (r.error === 'expired') { U.step = 'ask'; U.token = ''; return showErrors({ form: 'That took more than 10 minutes, so please start again.' }) }
      if (r.error) return showErrors({ sp: 'This password doesn’t meet the guidelines below.' })
      const name = f.fu
      A.loginAs(name); toast('Your new password is saved. Log in with it now.')
    })
  },
  async signin() { U.err = ''; sessionStorage.setItem('signing-in', '1'); try { await api.signIn() } catch { sessionStorage.removeItem('signing-in'); U.err = 'Google login didn’t open. Please try again.'; draw() } },
  async join() {
    const name = $('#name').value.trim()
    if (!name) return toast('Add a name or nickname first.')
    if (!$('#adult').checked) return toast('This test is only for people aged 18 or older.')
    if (!$('#agree').checked) return toast('Please tick the second box if you agree.')
    try { me = await api.join(name); U.view = 'app'; hideToast(); draw(true); track() } catch { fail() }
  },
  async cancelJoin() { try { await api.deleteAccount(); location.reload() } catch { fail() } },
  path(v) { const first = !S.path; change(() => S.path = v); if (first) { U.tab = 'home'; maybeTip() } else toast('Your steps and questions have changed to match.') },
  openTip() { history.pushState({ tab: U.tab, i: (history.state?.i || 0) + 1 }, ''); hideToast(); U.tip = tipToday(); U.again = true; draw(true) },
  closeTip() { if (U.again) return history.back(); U.tip = null; draw(true) },
  // Each page change is a browser history step, so the phone's back button works too.
  tab(v) { if (v !== U.tab) history.pushState({ tab: v, i: (history.state?.i || 0) + 1 }, ''); openTab(v) },
  back() { history.state?.i > 0 ? history.back() : A.tab('home') },
  // Picking a face. It is saved only when the user has said yes to saving moods.
  mood(v) {
    if (!L.MOODS.includes(v)) return
    U.mood = v; U.moodGo = false
    if (S.moodSave) { S.moods[L.today()] = v; save() }
    if (v === 'unsure') return A.chatFrom('mood')
    draw()
    document.querySelector('.reply')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  },
  moodGo() { U.moodGo = true; draw() },
  // Opens the chat. Coming from "Not sure", the chat starts with that mood's message.
  chatFrom(v) {
    if (!U.chat.length) U.chatHello = v === 'mood' ? C.MOOD.unsure.say : C.CHAT_HELLO
    A.tab('chat')
  },
  ask(v) { U.msg = v; A.send() },
  send() {
    const t = U.msg.trim()
    if (U.chatBusy) return
    if (!t) return toast('Type a message first.')
    if (t.length > MSG_MAX) return toast(`Keep it to ${MSG_MAX} characters.`)
    U.chat.push({ r: 'user', t }); U.msg = ''
    if (C.CRISIS.test(t)) U.crisis = true
    talk()
  },
  retry() { if (U.chat.at(-1)?.r === 'user') talk() },
  slot(v) {
    const [i, t] = v.split('|')
    if (U.pick.doc !== +i) U.pick = { doc: +i }
    U.pick.t = t; U.pick.err = ''; draw()
  },
  book(v) {
    const i = +v, d = C.DOCTORS[i], p = U.pick.doc === i ? U.pick : { doc: i }
    const others = S.appts.filter(a => a.id !== p.from)
    const err = d ? L.slotProblem(d, p.d, p.t, others) : 'Pick a doctor.'
    if (err) { U.pick = { ...p, err }; draw(); return document.querySelector('.doc[open] .err')?.scrollIntoView({ block: 'center' }) }
    const id = 'CP-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0, 6).padStart(6, '0')
    change(() => { S.appts = S.appts.filter(a => a.id !== p.from); S.appts.push({ id, doc: i, d: p.d, t: p.t, made: L.today() }) })
    U.changed = !!p.from; U.pick = {}; U.booked = id; draw(true); earn()
  },
  booked() { U.booked = null; U.changed = false; draw(true) },
  // Change: open that doctor with the booked date and time; booking the new time replaces it.
  change(v) {
    const a = S.appts.find(x => x.id === v)
    if (!a) return
    U.docFilter = ''; U.pick = { doc: a.doc, d: a.d, t: a.t, from: a.id, was: { d: a.d, t: a.t } }; draw()
    document.querySelector('.doc[open]')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  },
  keep() { U.pick = {}; draw() },
  // Phase 5
  partyClose() { document.querySelector('.party')?.remove() },
  partyGo() { A.partyClose(); A.tab('rewards') },
  async rwLoad() { U.rw = undefined; draw(); await loadRewards(); draw() },
  gift(v) { if (U.rw?.coins >= L.GIFT && U.rw.items.some(g => g.id === v && g.available)) { U.gift = v; U.oe = {}; draw(true) } },
  giftBack() { U.gift = ''; U.oe = {}; draw(true) },
  size(v) { U.o.size = v; delete U.oe.size; draw() },
  async order() {
    if (U.ordering) return
    const o = U.o, t = k => (o[k] || '').trim(), e = {}
    if (U.gift === 'apparel' && !o.size) e.size = 'Choose a size.'
    if (!t('name')) e.name = 'Add the name to send it to.'
    if (!t('flat')) e.flat = 'Add the flat or house number.'
    if (!t('loc')) e.loc = 'Add the locality.'
    if (!t('dist')) e.dist = 'Add the district.'
    if (!/^[1-9]\d{5}$/.test(t('pin'))) e.pin = 'A PIN code has 6 digits and doesn’t start with 0.'
    U.oe = e
    if (Object.keys(e).length) { draw(); return $(`#o-${Object.keys(e).find(k => k !== 'size') || 'name'}`)?.focus() }
    U.ordering = true; draw()
    const a = { item: U.gift, size: U.gift === 'apparel' ? o.size : null, name: t('name'), flat: t('flat'), locality: t('loc'), district: t('dist'), pin: t('pin') }
    try {
      const r = await api.redeem(a)
      if (r.error) U.oe = { form: { coins: 'You don’t have enough coins yet.', unavailable: 'Sorry, this gift has just run out. Please choose another.' }[r.error] || 'Please check the details and try again.' }
      else { U.ordered = { ...a, ref: r.ref, coins: r.coins }; U.gift = ''; U.o = {} }
    } catch { U.oe = { form: 'That didn’t go through. Check your internet and try again.' } }
    U.ordering = false; await loadRewards(); draw(true)
  },
  orderDone() { U.ordered = null; draw(true) },
  // Phase 6
  rxLoad() { U.rx = undefined; draw(); loadRx() },
  async rxSave() {
    if (!U.rxNew) { U.rxErr = 'Choose a file first.'; return draw() }
    const f = { id: crypto.randomUUID(), owner: user.id, ...U.rxNew, doctor: U.rxd.trim().slice(0, 60), visit: U.rxv && U.rxv <= L.today() ? U.rxv : L.today(), added: new Date().toISOString() }
    try { await files.add(f); files.keep(); U.rxNew = null; U.rxd = ''; U.rxv = ''; U.rxErr = ''; await loadRx(); toast('Saved on this phone only.') }
    catch { U.rxErr = 'That didn’t save. This phone may be out of space.'; draw() }
  },
  rxOpen(v) {
    const f = U.rx?.find(x => x.id === v)
    if (!f) return
    if (f.kind !== 'pdf') { U.rxSee = v; draw(); return $('.viewer .go')?.focus() }
    const l = document.createElement('a'); l.href = rxUrls[v]; l.target = '_blank'; l.rel = 'noopener'; document.body.append(l); l.click(); l.remove()
  },
  rxClose() { const v = U.rxSee; U.rxSee = ''; draw(); $(`[data-a=rxOpen][data-v="${v}"]`)?.focus() },
  async rxDel(v) {
    const f = U.rx?.find(x => x.id === v)
    if (!f) return
    try { await files.remove(v); await loadRx(); toast('Removed.', async () => { await files.add(f); loadRx() }) } catch { fail() }
  },
  // Phase 7
  med() {
    const n = U.medN.trim(), t = U.medT || nowHM(), d = L.today()
    if (!n) { toast('Write the medicine’s name first.'); return $('#medN')?.focus() }
    if (!/^\d\d:\d\d$/.test(t)) return toast('Add the time you took it.')
    if (t > nowHM()) return toast('That time hasn’t come yet today.')
    U.medN = ''; U.medT = ''
    change(() => { (S.meds[d] ??= []).push({ n: n.slice(0, 60), t }); S.meds[d].sort((a, b) => a.t.localeCompare(b.t)) }, `Saved ${n}.`)
  },
  unmed(v) { const l = S.meds[L.today()]; if (l?.[+v]) change(() => { l.splice(+v, 1); if (!l.length) delete S.meds[L.today()] }, 'Removed.') },
  // From the cycle page: the booking page, showing the doctors for periods and hormones.
  bookFor() { A.tab('doctors'); U.docFilter = 'cycle'; draw(true) },
  docAll() { U.docFilter = ''; draw() },
  calMove(v) { const m = moveMonth(U.cal || thisMonth(), +v); if (m >= EARLIEST() && m <= thisMonth()) { U.cal = m; draw() } },
  calTo(v) { if (/^\d{4}-\d\d$/.test(v)) { U.cal = v; draw() } A.jump('cal') },
  jump(id) { document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }) },
  unbook(v) { if (S.appts.some(a => a.id === v)) change(() => S.appts = S.appts.filter(a => a.id !== v), 'Appointment cancelled.') },
  moodSave() {
    if (!S.moodSave) return change(() => { S.moodSave = true; if (U.mood) S.moods[L.today()] = U.mood }, 'Your moods will be saved from now on.')
    const had = Object.keys(S.moods).length
    change(() => { S.moodSave = false; S.moods = {} }, had ? 'Mood saving is off, and saved moods are deleted.' : 'Mood saving is off.')
  },
  step(v) { change(() => flip(S.done, v)) },
  q(v) { change(() => flip(S.qs, v)) },
  result() {
    const miss = L.needed(S.ans).find(k => !S.ans[k])
    if (miss && !S.ans.red.length) { toast('One more to answer. “Not sure” is fine where offered.'); $('#f-' + miss).scrollIntoView({ block: 'center' }); return }
    S.result = true; if (!S.done.includes('check')) S.done.push('check'); save(); draw(true)
  },
  edit() { S.result = false; save(); draw(true) },
  day(v) {
    // No Undo in this message: it would switch the day straight back on.
    if (S.periods.includes(v)) { change(() => S.periods = S.periods.filter(p => p !== v)); return toast(`${L.nice(v)} is no longer logged.`) }
    U.pop = v; addPeriod(v); U.pop = ''
  },
  log() { addPeriod($('#pd').value) },
  unlog(v) { if (S.periods.includes(v)) change(() => S.periods = S.periods.filter(p => p !== v), 'Removed.') },
  sym(v) { flip(U.sym, v); draw() },
  saveNote() {
    if (!U.sym.length && !U.note.trim()) return toast('Pick a sign or write a note first.')
    change(() => { S.notes.push({ d: L.today(), s: U.sym, t: U.note.trim() }); U.sym = []; U.note = '' }, 'Saved.')
  },
  unnote(v) { if (S.notes[+v]) change(() => S.notes.splice(+v, 1), 'Removed.') },
  own() { const t = U.draft.trim(); if (!t) return toast('Write a question first.'); U.draft = ''; change(() => { if (!S.own.includes(t)) S.own.push(t) }) },
  unown(v) { if (S.own[+v] != null) change(() => S.own.splice(+v, 1), 'Removed.') },
  addsaid(v) { if (!S.own.includes(v)) change(() => S.own.push(v), 'Added to your visit questions.') },
  async copy() { try { await navigator.clipboard.writeText($('#sum').textContent); toast('Copied. Paste it into your notes or a message.') } catch { toast('Copy was blocked. Press and hold the text to select it.') } },
  took(v) {
    change(() => {
      const d = L.today(), keep = Object.keys(S.taken).sort().slice(-59)
      S.taken = Object.fromEntries(keep.map(k => [k, S.taken[k]]))
      flip(S.taken[d] ??= [], v)
    })
  },
  rd(v) { flip(U.rd, +v); draw() },
  rn() { U.rn = !U.rn; draw() },
  async addRem() {
    const label = U.rl.trim()
    if (!label) return toast('Add the medicine’s name.')
    if (!U.rt) return toast('Pick a time.')
    if (!U.rd.length) return toast('Pick at least one day.')
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
    if (await remote(() => api.addReminder({ label, at: U.rt, days: U.rd, tz, show_name: U.rn }))) {
      U.rl = ''; U.rt = ''; U.rd = [0, 1, 2, 3, 4, 5, 6]; U.rn = false; draw()
      toast(push ? 'Reminder saved.' : 'Reminder saved. Turn on notifications above to be alerted.')
    }
  },
  pauseRem(v) { remote(() => api.setReminder(v, { active: !rems.find(r => r.id === v).active })) },
  async dropRem(v) { if (await remote(() => api.dropReminder(v))) toast('Reminder removed.') },
  async pushOn() {
    try {
      push = await api.pushOn(); draw()
      toast(push ? 'Notifications are on.' : 'Notifications are blocked. Allow them for this app in your phone’s settings.')
    } catch { toast('Notifications couldn’t be turned on. Please try again.') }
  },
  async pushOff() { try { await api.pushOff(); push = false; draw() } catch { fail() } },
  async rename() { const n = $('#newName').value.trim(); if (!n) return toast('Add a name first.'); try { await api.rename(user.id, n); me.name = n; draw(); toast('Name saved.') } catch { fail() } },
  async signout() {
    await flush()
    if (dirty) return toast('Your last change hasn’t saved yet. Connect to the internet, then log out.')
    ping(); await api.signOut(); location.reload()
  },
  async wipe() {
    if ($('#sure').value.trim().toUpperCase() !== 'DELETE') return toast('Type DELETE in the box first.')
    clearTimeout(timer); dirty = false
    try { await api.deleteAccount(); await files.removeAll(user.id).catch(() => {}); U.view = 'done'; location.reload() } catch { fail() }
  },
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]')
  if (!b) return
  const [a, k] = b.dataset.a.split(':'), v = b.dataset.v
  if (a === 'ans') change(() => S.ans[k] = v)
  else if (a === 'multi') change(() => flip(S.ans[k], v))
  else A[a]?.(v)
})
document.addEventListener('input', e => {
  const i = e.target.id
  if (i.startsWith('o-')) { U.o[i.slice(2)] = e.target.value; if (U.oe[i.slice(2)]) { delete U.oe[i.slice(2)]; e.target.removeAttribute('aria-invalid'); $('#oe-' + i.slice(2))?.remove() } }
  if (['find', 'draft', 'note', 'rl', 'rt', 'name', 'msg', 'rxd', 'rxv', 'medN', 'medT'].includes(i)) { U[i] = e.target.value; if (i === 'find') $('#hits').innerHTML = hits() }
  // A booking date. Changing doctor starts the choice again.
  const bd = e.target.dataset.bd
  if (bd != null) { if (U.pick.doc !== +bd) U.pick = { doc: +bd }; U.pick.d = e.target.value; U.pick.err = ''; if (U.pick.t && L.slotProblem(C.DOCTORS[+bd], U.pick.d, U.pick.t, S.appts).includes('time has passed')) U.pick.t = ''; draw() }
})
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'draft') A.own()
  // Enter sends a chat message; Shift+Enter starts a new line.
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.id === 'msg') { e.preventDefault(); A.send() }
})
document.addEventListener('input', e => {
  const t = e.target
  if (!t.matches('[data-f]')) return
  U.f[t.id] = t.type === 'checkbox' ? t.checked : t.value
  if (t.tagName === 'SELECT') { setErr(t.id); draw() } else live(t.id)
})
// Phase 6: a chosen prescription is checked by its first bytes and kept in memory until it's saved.
document.addEventListener('change', async e => {
  if (e.target.id !== 'rxf') return
  const f = e.target.files[0]; U.rxErr = ''; U.rxNew = null
  if (f && f.size > L.FILE_MAX) U.rxErr = 'That file is bigger than 10 MB. Try a smaller photo or PDF.'
  else if (f) {
    const buf = await f.arrayBuffer(), kind = L.fileKind(new Uint8Array(buf.slice(0, 16)))
    if (!kind) U.rxErr = 'Only JPG, PNG and PDF files can be added.'
    else U.rxNew = { name: f.name.slice(0, 100), size: f.size, kind, blob: new Blob([buf], { type: L.FILE_TYPES[kind] }) }
  }
  draw()
})
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  if (document.querySelector('.party')) A.partyClose()
  else if (U.rxSee) A.rxClose()
})
document.addEventListener('focusout', e => { if (e.target.matches('[data-f]')) left(e.target.id) })
document.addEventListener('submit', e => { e.preventDefault(); A[e.target.dataset.submit]?.() })

/* ---------- start ---------- */
async function start() {
  if (opening) {
    app.classList.add('welcome')
    intro($('#main'), () => { opening = false; app.classList.remove('welcome'); hideToast(); draw(true) })
  }
  if (!api.ready) { U.view = 'setup'; return draw(true) }
  draw(true)
  try {
    user = await api.user()
    if (/^\/admin\/?$/.test(location.pathname)) return (await import('./admin.js')).admin(api, user, $('#main'))
    if (!user) { U.view = 'login'; return draw(true) }
    await enter()
  } catch (err) { console.error(err); U.view = 'error'; draw(true) }
}
// Opens the app for the signed-in user, or the "Before you start" page for a new Google account.
async function enter() {
  me = await api.profile()
  if (!me) { U.view = 'join'; return draw(true) }
  const [e, r, p] = await Promise.all([api.load(), api.reminders(), api.pushState().catch(() => false)])
  S = L.clean(e?.data); rev = e?.rev ?? 0; rems = r; push = p
  U.view = 'app'
  if (new URLSearchParams(location.search).get('open') === 'remind') U.tab = 'remind'
  history.replaceState({ tab: U.tab, i: 0 }, '')
  draw(true); track(); maybeTip()
  loadRewards().then(() => U.tab === 'home' && draw()); loadRx()
}
document.addEventListener('visibilitychange', async () => {
  if (U.view !== 'app') return
  if (document.hidden) { ping(); from = 0; flush() }
  else { track(); await refresh(); maybeTip() }
})
addEventListener('popstate', e => { if (U.view === 'app' && e.state?.tab) openTab(e.state.tab) })
addEventListener('online', flush)
addEventListener('beforeunload', e => { if (dirty) { flush(); e.preventDefault() } })
if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'demo') navigator.serviceWorker.register('/sw.js')
start()
