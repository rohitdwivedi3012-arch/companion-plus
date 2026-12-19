// Stand-in for api.js used by `npm run demo` and the browser tests. Nothing leaves the page.
// It is left out of the production build.
import * as L from './logic.js'
import { usernameRules, passwordRules, passes, normAnswer } from '../supabase/functions/_shared/rules.js'
const get = (k, d) => JSON.parse(sessionStorage.getItem('demo-' + k) ?? 'null') ?? d
const put = (k, v) => sessionStorage.setItem('demo-' + k, JSON.stringify(v))
const GIFTS = [['mug', 'Coffee mug', 'A ceramic mug for your morning chai or coffee.'], ['watch', 'Wrist watch', 'A slim watch with a soft strap.'],
  ['chocolates', 'Chocolate hamper', 'A box of assorted chocolates.'], ['apparel', 'Cotton T-shirt', 'A soft cotton T-shirt in your size.']]
const ago = d => new Date(Date.now() - d * 864e5).toISOString()

// Username accounts, kept the way the database keeps them: lockouts, every saved answer must match.
const QUESTIONS = ['What is your pet name?', 'What is the name of your school?', 'What is the name of your favorite food?', 'What is your birth month?', 'What is the name of your favorite teacher?']
const questions = () => get('questions', QUESTIONS.map((text, i) => ({ id: i + 1, text, built_in: true })))
const accounts = () => get('accounts', [])
const enter = a => { put('user', { id: 'demo-' + a.username }); put('profile', { name: a.username, username: a.username, member_no: 1 }) }
function refused(kind, key) {
  const t = get('tries', {}), k = kind + ':' + key, n = (t[k] || 0) + 1
  t[k] = n; put('tries', t)
  if (n >= 3) { put('locks', { ...get('locks', {}), [k]: Date.now() + 15 * 60e3 }); return { error: 'locked', minutes: 15 } }
  return { error: 'wrong', left: 3 - n }
}
const lockedFor = (kind, key) => Math.max(0, Math.ceil(((get('locks', {})[kind + ':' + key] || 0) - Date.now()) / 60e3))
const passed = (kind, key) => { const t = get('tries', {}); delete t[kind + ':' + key]; put('tries', t) }
const find = (kind, v) => accounts().find(a => kind === 'email' ? a.email === v.trim().toLowerCase() : a.username === v)
const keyFor = (kind, v) => kind === 'email' ? v.trim().toLowerCase() : v

export const api = {
  ready: true,
  user: async () => get('user', null),
  async signIn() { put('user', { id: 'demo' }); location.reload() },
  async signOut() { put('user', null); put('profile', null) },
  profile: async () => get('profile', null),
  options: async () => ({ required: get('required', 2), questions: questions().map(({ id, text }) => ({ id, text })) }),
  usernameFree: async u => !accounts().some(a => a.username.toLowerCase() === u.toLowerCase()),
  async signUp(f) {
    if (new URLSearchParams(location.search).has('offline')) throw new Error('offline')
    if (!passes(usernameRules(f.username)) || !passes(passwordRules(f.password, f.username))) return { error: 'rules' }
    if (!await this.usernameFree(f.username)) return { error: 'username_taken' }
    if (accounts().some(a => a.email === f.email.trim().toLowerCase())) return { error: 'email_taken' }
    const a = { username: f.username, password: f.password, email: f.email.trim().toLowerCase(), answers: Object.fromEntries(Object.entries(f.answers).map(([k, v]) => [k, normAnswer(v)])) }
    put('accounts', [...accounts(), a]); enter(a); return {}
  },
  async logIn(u, pw) {
    const m = lockedFor('login', u)
    if (m) return { error: 'locked', minutes: m }
    const a = accounts().find(x => x.username === u && x.password === pw)
    if (!a) return refused('login', u)
    passed('login', u); enter(a); return {}
  },
  async questionsFor(kind, v) {
    const m = lockedFor('forgot-' + kind, keyFor(kind, v))
    if (m) return { error: 'locked', minutes: m }
    const a = find(kind, v)
    return a ? { questions: questions().filter(q => q.id in a.answers).map(({ id, text }) => ({ id, text })) } : { error: 'unknown' }
  },
  async answer(kind, v, given) {
    const k = keyFor(kind, v), m = lockedFor('forgot-' + kind, k)
    if (m) return { error: 'locked', minutes: m }
    const a = find(kind, v)
    if (!a) return { error: 'unknown' }
    if (!Object.entries(a.answers).every(([q, x]) => normAnswer(given[q]) === x)) return refused('forgot-' + kind, k)
    passed('forgot-' + kind, k)
    if (kind === 'email') return { username: a.username }
    const token = crypto.randomUUID(); put('reset', { token, username: a.username, ends: Date.now() + 10 * 60e3 }); return { token }
  },
  async resetPassword(username, token, password) {
    const r = get('reset', null)
    if (!passes(passwordRules(password, username))) return { error: 'rules' }
    if (!r || r.token !== token || r.username !== username || r.ends < Date.now()) return { error: 'expired' }
    put('reset', null); put('accounts', accounts().map(a => a.username === username ? { ...a, password } : a)); return { ok: true }
  },
  async addQuestion(text) {
    const q = questions()
    if (q.some(x => x.text.trim().toLowerCase() === text.trim().toLowerCase())) throw { code: '23505' }
    put('questions', [...q, { id: q.length + 1, text: text.trim(), built_in: false }])
  },
  async setRequired(n) { put('required', n) },
  async join(name) { put('profile', { name, member_no: 1 }); return get('profile') },
  async rename(_, name) { put('profile', { name, member_no: 1 }) },
  load: async () => get('entries', null),
  async save(_, data, rev) { put('entries', { data, rev: (rev || 0) + 1 }); return (rev || 0) + 1 },
  reminders: async () => get('rem', []),
  async addReminder(r) { put('rem', [...get('rem', []), { show_name: false, active: true, ...r, id: crypto.randomUUID() }]) },
  async setReminder(id, r) { put('rem', get('rem', []).map(x => x.id === id ? { ...x, ...r } : x)) },
  async dropReminder(id) { put('rem', get('rem', []).filter(x => x.id !== id)) },
  async ping() { put('pings', get('pings', 0) + 1) },
  async deleteAccount() { const u = get('profile', {})?.username; put('accounts', accounts().filter(a => a.username !== u)); for (const k of ['user', 'profile', 'entries', 'rem', 'push', 'claims', 'orders']) sessionStorage.removeItem('demo-' + k) },
  async report() {
    if (!new URLSearchParams(location.search).has('admin')) throw { code: '42501' }
    const m = [[4, 'Sample Asha', 'Active', 9, 0.02, 6, 2840], [3, 'Sample Meera', 'Active', 12, 2, 4, 1310], [2, 'Sample Kavya', 'Dropped user', 50, 35, 2, 420], [1, null, 'Deleted user', null, 30, 3, 900]]
    return {
      members: [...accounts().map((a, i) => ({ no: 10 + i, name: a.username, username: a.username, status: 'Active', joined: ago(0), last_seen: ago(0), visits: 0, seconds: 0, password_set: true })),
        ...m.map(([no, name, status, j, l, visits, seconds]) => ({ no, name, username: no === 4 ? 'SampleAsha1' : null, status, joined: j && ago(j), last_seen: ago(l), visits, seconds, password_set: no === 4 }))],
      questions: questions(), required: get('required', 2),
      visits: m.flatMap(([no, name, , , l, n, s]) => Array.from({ length: n }, (_, i) => ({ no, name, started: ago(l + i * 1.3), seconds: Math.round(s / n) }))).sort((a, b) => a.started < b.started ? 1 : -1),
    }
  },
  // Rewards with the database's rules: the activity must be in the saved entries, once a month each.
  async rewards() {
    const m = L.lastMonths(1)[0], claims = get('claims', []), orders = get('orders', []), stock = get('stock', { mug: 40, watch: 0, chocolates: 30, apparel: 25 })
    return { coins: claims.length * 10 - orders.length * 50, month: m, earned: claims.filter(c => c.month === m).map(c => c.kind).sort(),
      items: GIFTS.map(([id, name, about]) => ({ id, name, about, available: stock[id] > 0 })), orders: [...orders].reverse() }
  },
  async claim(what) {
    if (new URLSearchParams(location.search).has('offline')) throw new Error('offline')
    const m = L.lastMonths(1)[0], claims = get('claims', []), S = L.clean(get('entries', null)?.data)
    if (!['period', 'three', 'appt'].includes(what)) throw new Error('unknown reward')
    const ok = L.rewardKinds(S).includes(what) && !claims.some(c => c.kind === what && c.month === m)
    if (ok) put('claims', [...claims, { kind: what, month: m }])
    return { awarded: ok, coins: (await this.rewards()).coins }
  },
  async redeem(o) {
    const r = await this.rewards(), stock = get('stock', { mug: 40, watch: 0, chocolates: 30, apparel: 25 })
    if (r.coins < 50) return { error: 'coins' }
    if (!(stock[o.item] > 0)) return { error: 'unavailable' }
    const ref = 'GF-' + crypto.randomUUID().slice(0, 6).toUpperCase()
    stock[o.item]--; put('stock', stock)
    put('orders', [...get('orders', []), { ref, item: o.item, size: o.size || null, status: 'Placed', at: new Date().toISOString() }])
    return { ref, coins: r.coins - 50 }
  },
  // A pretend Companion with the same rules as the real one: health topics only, 30 messages a day.
  async chat(messages) {
    if (new URLSearchParams(location.search).has('offline')) throw new Error('offline')
    await new Promise(r => setTimeout(r, 500))
    const used = get('chats', 0)
    if (used >= 30) return { error: 'limit' }
    put('chats', used + 1)
    const q = messages.at(-1).content
    const reply = /die|suicid|harm|hurt|kill/i.test(q)
      ? 'I’m really sorry you’re feeling this way. You don’t have to go through it alone. Please call **Tele-MANAS on 14416** now, or 112 in an emergency, and reach out to someone you trust. **This is a demo reply.**'
      : /period|bleed|cramp|pcos|mood|sad|low|anxious|stress|sleep|tired|pain|health|feel|body|weight|acne/i.test(q)
      ? 'Thanks for telling me. Many people feel this way. Notice when it happens and how long it lasts, and talk to a doctor if it keeps going or gets worse. **This is a demo reply.**'
      : 'I’m sorry, I won’t be able to help you with that. I can only talk about physical health, mental health and periods.'
    return { reply, left: 30 - used - 1 }
  },
  pushSupported: () => true,
  pushState: async () => get('push', false),
  async pushOn() { put('push', true); return true },
  async pushOff() { put('push', false) },
}
