import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/mukta/latin-400.css'
import '@fontsource/mukta/latin-700.css'
import './style.css'
import * as C from './content.js'
import * as L from './logic.js'
import { ART, FLAG, SCENE, board, plus } from './art.js'
import { intro } from './intro.js'
import * as R from '../supabase/functions/_shared/rules.js'

const { api } = import.meta.env.MODE === 'demo' ? await import('./demo.js') : await import('./api.js')
const $ = s => document.querySelector(s)
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const app = $('#app')

let S = L.blank(), user = null, me = null, rev = 0, rems = [], push = false
// Things on screen that aren't saved.
const U = { view: 'loading', tab: 'home', draft: '', find: '', sym: [], note: '', pop: '', rl: '', rt: '', rd: [0, 1, 2, 3, 4, 5, 6], rn: false, name: '', tip: null, err: '',
  // The sign-up, log-in and forgot pages: typed values, errors under each box, and where in the steps.
  f: {}, fe: {}, show: {}, step: 'ask', opts: null, found: null, token: '', got: '' }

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
// The last two weeks as keys, today first. A logged start is a pressed key with a full drop.
const dayKeys = () => [...Array.from({ length: 14 }, (_, i) => {
  const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - i)
  const iso = [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(x => String(x).padStart(2, '0')).join('-'), on = S.periods.includes(iso)
  return `<button class="key ${i ? '' : 'today'} ${iso === U.pop ? 'pop' : ''}" data-a="day" data-v="${iso}" aria-pressed="${on}" aria-label="Period started ${i ? '' : 'today, '}${t.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}"><small>${i ? DAYS[t.getDay()] : 'Today'}</small><b>${t.getDate()}</b>${on ? '<em>Undo</em>' : DROP}</button>`
}), `<button class="key older" data-a="tab" data-v="track"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH.cal}"/></svg><small>Older date</small></button>`]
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

  home: () => {
    const last = S.periods.at(-1), d = last ? L.dayNum(L.today()) - L.dayNum(last) + 1 : 0, list = C.STEPS[S.path], due = doses()
    const hi = L.upper(S.ans), n = list.filter(x => S.done.includes(x[0])).length, g = L.gaps(S.periods).at(-1), tip = tipToday(), on = rems.filter(x => x.active).length, asks = S.qs.length + S.own.length
    const tools = {
      check: pic('tab', 'check', media(SCENE.check, 'sun', S.result ? badge('tick', 'Done') : badge('clock', '2 minutes')), S.result ? 'See my result' : 'Start the check', 'See if your signs are worth a visit'),
      visit: pic('tab', 'visit', media(SCENE.visit, 'blush', badge('list', asks ? count(asks, 'question') : 'No questions yet')), 'Prepare a visit', 'Questions and a summary to show'),
      explain: pic('tab', 'explain', media(SCENE.explain, 'mint', badge('list', count(C.MEDS.length, 'medicine'))), 'Look up a medicine', 'What it’s for and what to watch'),
      remind: pic('tab', 'remind', media(SCENE.remind, 'sky', badge('clock', on ? count(on, 'reminder') : 'None set')), 'Set a reminder', 'For the medicines you take'),
    }
    return `<header class="hero"><h1>${hello()}, ${esc(me.name)}</h1></header><div class="sec">
${card(`<h2>Your cycle today</h2><p class="sub">${S.ans.horm === 'Yes' ? 'Hormonal contraception, pregnancy or breastfeeding changes your cycle, so the day count may not mean much now.' : d > 91 ? 'It has been more than 90 days. Book a doctor’s visit, and take a pregnancy test if that’s possible.' : `The next period usually starts between day 21 and day ${hi}.`}</p>
${rail('r-today', [
  pic('tab', 'track', media(board(d, hi), 'mint', d ? badge('cal', 'Day ' + d) : ''), d ? `Day ${d} of this cycle` : 'No period logged yet', '', d ? `Started ${L.nice(last)}` : 'Log your last period to start the count', `${d ? '<i class="k-now">Today</i>' : ''}${d > 1 ? '<i class="k-past">So far</i>' : ''}<i class="k-next">Usual start</i>`),
  pic('openTip', '', media(ART[tip.art], 'sun'), tip.title, 'Today’s tip', tip.source ? `Source: ${tip.source[0]}` : ''),
  pic('tab', 'track', media(SCENE.track, 'blush', g ? badge('cal', count(g.n, 'day')) : ''), 'Days between periods', g ? 'Your latest gap' : 'Log two dates to see your first gap', `${count(S.periods.length, 'date')} logged`),
], 'big')}<h3>Did your period start?</h3><p class="sub">Tap the first day. Tap it again to undo.</p>${rail('r-days', dayKeys(), 'days')}`)}
${due && card(`<h2>Medicines today</h2><p class="sub">Tick each one when you’ve taken it.</p>${due}`)}
${card(`<h2>${S.path === 'post' ? 'Make sense of your treatment' : 'Get ready to ask for help'}</h2><p class="sub">Pick what would help you most right now.</p>${rail('r-tools', (S.path === 'post' ? ['explain', 'visit', 'remind', 'check'] : ['check', 'visit', 'explain', 'remind']).map(k => tools[k]))}`)}
${card(`<h2>${S.path === 'post' ? 'What to do after a diagnosis' : 'What to do before a diagnosis'}</h2><p class="sub">${n} of ${list.length} done. Go in any order.</p><div class="steps" aria-hidden="true">${list.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
${list.map(([k, t, w]) => tick('st-' + k, 'step', k, S.done.includes(k), t, w)).join('')}`)}
${card(`<p class="helpline">In case you are not comfortable speaking, reach out to Tele‑MANAS, reachable anytime on <a href="tel:14416">14416</a> or <a href="tel:18008914416">1800-891-4416</a> ${FLAG}</p>`)}</div>`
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
    const g = L.gaps(S.periods), hi = L.upper(S.ans)
    return `${page('Your periods and signs')}<div class="sec"><section class="card">${media(SCENE.track, 'blush banner', badge('cal', `${count(S.periods.length, 'date')} logged`))}<label class="f" for="pd">First day of a period</label><input type="date" id="pd" max="${L.today()}"><div class="row">${btn('log', 'Save date')}</div></section><section class="card">
<h2>Days between periods</h2>${g.length ? g.slice(-8).reverse().map(x => `<div class="bar ${x.n < 21 || x.n > hi ? 'out' : ''}"><span>${L.nice(x.from).replace(/ \d{4}$/, '')}</span><i style="width:${Math.max(4, Math.min(100, x.n))}%"></i><b>${x.n} days</b></div>`).join('') + `<p class="s">Coral bars are outside 21 to ${hi} days. If you forgot to log a period, the gap will look too long.</p>` : '<p>Log two start dates to see your first gap. Old dates from memory or your calendar count too.</p>'}
${S.periods.length ? `<details><summary>Logged dates (${S.periods.length})</summary><div>${[...S.periods].reverse().map(p => `<div class="li"><div>${L.nice(p)}</div>${btn('unlog', 'Remove', 'txt', p)}</div>`).join('')}</div></details>` : ''}</section><section class="card">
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
const UNDER = { check: 'home', visit: 'home' }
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
}
const tipToday = () => C.TIPS[L.tipIndex(L.today(), C.TIPS.length)]
function maybeTip() {
  if (U.view === 'app' && S.path && S.seen !== L.today()) { U.tip = tipToday(); S.seen = L.today(); save(); draw(true) }
}

const openTab = v => { hideToast(); U.tip = null; U.again = false; U.tab = v; draw(true) }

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
  openTip() { history.pushState({ tab: 'home', i: (history.state?.i || 0) + 1 }, ''); hideToast(); U.tip = tipToday(); U.again = true; draw(true) },
  closeTip() { if (U.again) return history.back(); U.tip = null; draw(true) },
  // Each page change is a browser history step, so the phone's back button works too.
  tab(v) { if (v !== U.tab) history.pushState({ tab: v, i: (history.state?.i || 0) + 1 }, ''); openTab(v) },
  back() { history.state?.i > 0 ? history.back() : A.tab('home') },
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
    try { await api.deleteAccount(); U.view = 'done'; location.reload() } catch { fail() }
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
  if (['find', 'draft', 'note', 'rl', 'rt', 'name'].includes(i)) { U[i] = e.target.value; if (i === 'find') $('#hits').innerHTML = hits() }
})
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'draft') A.own() })
document.addEventListener('input', e => {
  const t = e.target
  if (!t.matches('[data-f]')) return
  U.f[t.id] = t.type === 'checkbox' ? t.checked : t.value
  if (t.tagName === 'SELECT') { setErr(t.id); draw() } else live(t.id)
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
