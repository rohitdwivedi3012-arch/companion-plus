// Stand-in for api.js used by `npm run demo` and the browser tests. Nothing leaves the page.
// It is left out of the production build.
const get = (k, d) => JSON.parse(sessionStorage.getItem('demo-' + k) ?? 'null') ?? d
const put = (k, v) => sessionStorage.setItem('demo-' + k, JSON.stringify(v))
const ago = d => new Date(Date.now() - d * 864e5).toISOString()

export const api = {
  ready: true,
  user: async () => get('user', null),
  async signIn() { put('user', { id: 'demo' }); location.reload() },
  async signOut() { put('user', null) },
  profile: async () => get('profile', null),
  async join(name) { put('profile', { name, member_no: 1 }); return get('profile') },
  async rename(_, name) { put('profile', { name, member_no: 1 }) },
  load: async () => get('entries', null),
  async save(_, data, rev) { put('entries', { data, rev: (rev || 0) + 1 }); return (rev || 0) + 1 },
  reminders: async () => get('rem', []),
  async addReminder(r) { put('rem', [...get('rem', []), { show_name: false, active: true, ...r, id: crypto.randomUUID() }]) },
  async setReminder(id, r) { put('rem', get('rem', []).map(x => x.id === id ? { ...x, ...r } : x)) },
  async dropReminder(id) { put('rem', get('rem', []).filter(x => x.id !== id)) },
  async ping() { put('pings', get('pings', 0) + 1) },
  async deleteAccount() { sessionStorage.clear() },
  async report() {
    if (!new URLSearchParams(location.search).has('admin')) throw { code: '42501' }
    const m = [[4, 'Sample Asha', 'Active', 9, 0.02, 6, 2840], [3, 'Sample Meera', 'Active', 12, 2, 4, 1310], [2, 'Sample Kavya', 'Dropped user', 40, 21, 2, 420], [1, null, 'Deleted user', null, 30, 3, 900]]
    return {
      members: m.map(([no, name, status, j, l, visits, seconds]) => ({ no, name, status, joined: j && ago(j), last_seen: ago(l), visits, seconds })),
      visits: m.flatMap(([no, name, , , l, n, s]) => Array.from({ length: n }, (_, i) => ({ no, name, started: ago(l + i * 1.3), seconds: Math.round(s / n) }))).sort((a, b) => a.started < b.started ? 1 : -1),
    }
  },
  pushSupported: () => true,
  pushState: async () => get('push', false),
  async pushOn() { put('push', true); return true },
  async pushOff() { put('push', false) },
}
