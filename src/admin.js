// The report page at /admin. The database refuses the data to anyone but the owner.
import { csv } from './logic.js'

const when = t => t ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
const time = s => s < 60 ? `${s} sec` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`
const id = n => 'User ' + String(n).padStart(3, '0')
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }

function table(heads, rows) {
  const t = el('table'), h = t.createTHead().insertRow(), b = t.createTBody()
  heads.forEach(x => h.append(el('th', x)))
  rows.forEach(r => { const tr = b.insertRow(); r.forEach((x, i) => { const td = tr.insertCell(); td.textContent = x; td.dataset.l = heads[i] }) })
  const w = el('div', null, 'scroll'); w.append(t); return w
}
function download(name, rows) {
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv(rows)], { type: 'text/csv' })); a.download = name
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function admin(api, user, main) {
  const sun = el('section', null, 'hero'), sec = el('section', null, 'sec')
  const button = (t, fn, cls = 'go') => { const b = el('button', t, cls); b.onclick = fn; return b }
  main.replaceChildren(sun, sec)
  document.getElementById('app').classList.add('wide')
  if (!user) { sun.append(el('h1', 'Log in'), button('Continue with Google', () => api.signIn())); return }
  let d
  try { d = await api.report() } catch (e) {
    const denied = e?.code === '42501'
    sun.append(el('h1', denied ? 'Page not found' : 'Couldn’t load the report'), denied ? Object.assign(el('a', 'Go to Companion+'), { href: '/' }) : button('Try again', () => location.reload()))
    return
  }
  const { members: m, visits: v } = d, midnight = new Date().setHours(0, 0, 0, 0)
  const since = t => new Set(v.filter(x => new Date(x.started) >= t).map(x => x.no)).size
  const name = x => x.name ?? 'Deleted user'

  sun.append(el('h1', 'Who is using Companion+'))
  const nums = el('div', null, 'nums')
  for (const [n, t] of [[m.filter(x => x.status !== 'Deleted user').length, 'users'], [since(midnight), 'opened it today'], [since(midnight - 6 * 864e5), 'in the last 7 days'], [time(m.reduce((a, x) => a + Number(x.seconds), 0)), 'total time used']]) {
    const c = el('div'); c.append(el('b', n), el('span', t)); nums.append(c)
  }
  const row = el('div', null, 'row')
  row.append(button('Download users', () => download('companion-users.csv', [['ID', 'Name', 'Status', 'Joined', 'Last opened', 'Visits', 'Seconds used'], ...m.map(x => [id(x.no), name(x), x.status, x.joined, x.last_seen, x.visits, x.seconds])])),
    button('Download visits', () => download('companion-visits.csv', [['ID', 'Name', 'Opened at', 'Seconds used'], ...v.map(x => [id(x.no), name(x), x.started, x.seconds])]), 'alt'),
    button('Refresh', () => location.reload(), 'alt'), button('Log out', async () => { await api.signOut(); location.reload() }, 'txt'))
  sun.append(nums, row)

  sec.append(el('h2', 'Users'), m.length ? table(['ID', 'Name', 'Status', 'Last opened', 'Visits', 'Time used'], m.map(x => [id(x.no), name(x), x.status, when(x.last_seen), x.visits, time(Number(x.seconds))])) : el('p', 'Nobody has joined yet.'))
  sec.append(el('p', '“Dropped user” means no visit for 14 days. Time counts only while the app is on screen, to within about half a minute.', 's'))
  sec.append(el('h2', 'Visits'))
  const q = el('input'); q.placeholder = 'Filter by name or ID'; q.setAttribute('aria-label', 'Filter visits by name or ID')
  const box = el('div')
  const show = () => {
    const s = q.value.trim().toLowerCase(), r = v.filter(x => `${name(x)} ${id(x.no)}`.toLowerCase().includes(s))
    box.replaceChildren(r.length ? table(['ID', 'Name', 'Opened at', 'Time used'], r.slice(0, 200).map(x => [id(x.no), name(x), when(x.started), time(x.seconds)])) : el('p', 'No visits to show.'))
    if (r.length > 200) box.append(el('p', `Showing the latest 200 of ${r.length}. Download the file for the rest.`, 's'))
  }
  q.oninput = show; show(); sec.append(q, box)
}
