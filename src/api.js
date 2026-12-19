// Everything that talks to Supabase.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_KEY
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY
const sb = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null
const ok = ({ data, error }) => { if (error) throw error; return data }

export const api = {
  ready: !!sb,
  async user() { return (await sb.auth.getSession()).data.session?.user ?? null },
  async signIn() {
    ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }))
  },
  async signOut() { await this.pushOff().catch(() => {}); await sb.auth.signOut({ scope: 'local' }) },

  // Username accounts. Answers that the app expects (wrong, locked, taken) come back as { error };
  // anything thrown is a network or server failure.
  options: async () => ok(await sb.rpc('signup_options')),
  usernameFree: async u => ok(await sb.rpc('username_free', { u })),
  async account(body) {
    const { data, error } = await sb.functions.invoke('account', { body })
    if (error) throw error
    return data
  },
  async signUp(form) {
    const r = await this.account({ action: 'signup', ...form })
    if (r.error) return r
    ok(await sb.auth.signInWithPassword({ email: r.email, password: form.password }))
    return {}
  },
  async logIn(u, pw) {
    const r = ok(await sb.rpc('acct_login', { u, pw }))
    if (r.error) return r
    ok(await sb.auth.signInWithPassword({ email: r.email, password: pw }))
    return {}
  },
  questionsFor: async (kind, v) => ok(await sb.rpc('acct_questions', { kind, v })),
  answer: async (kind, v, given) => ok(await sb.rpc('acct_answers', { kind, v, given })),
  resetPassword(username, token, password) { return this.account({ action: 'reset', username, token, password }) },
  addQuestion: async q => ok(await sb.rpc('admin_add_question', { q })),
  setRequired: async n => ok(await sb.rpc('admin_set_required', { n })),

  // Your Companion. Expected refusals (daily limit, bad input) come back as { error }; a thrown error is a failure.
  async chat(messages) {
    const { data, error } = await sb.functions.invoke('companion', { body: { messages } })
    if (error) {
      const body = await error.context?.json?.().catch(() => null)
      if (body?.error) return body
      throw error
    }
    return data
  },

  profile: async () => ok(await sb.from('profiles').select('name,member_no,username').maybeSingle()),
  async join(name) {
    ok(await sb.from('profiles').insert({ name, adult_ok: true, consent_version: 2 }))
    return this.profile()
  },
  rename: async (id, name) => ok(await sb.from('profiles').update({ name }).eq('id', id)),
  load: async () => ok(await sb.from('entries').select('data,rev').maybeSingle()),
  // Returns the new rev, or null when another device saved first.
  async save(uid, data, rev) {
    if (!rev) {
      const r = await sb.from('entries').insert({ data }).select('rev')
      if (r.error?.code === '23505') return null
      return ok(r)[0].rev
    }
    const r = ok(await sb.from('entries').update({ data, rev: rev + 1, updated_at: new Date().toISOString() }).eq('user_id', uid).eq('rev', rev).select('rev'))
    return r[0]?.rev ?? null
  },
  reminders: async () => ok(await sb.from('reminders').select('id,label,at,days,show_name,active').order('at')),
  addReminder: async r => ok(await sb.from('reminders').insert(r)),
  setReminder: async (id, r) => ok(await sb.from('reminders').update(r).eq('id', id)),
  dropReminder: async id => ok(await sb.from('reminders').delete().eq('id', id)),
  ping: async (visit, secs) => ok(await sb.rpc('visit_ping', { visit, secs })),
  async deleteAccount() {
    ok(await sb.rpc('delete_account'))
    await this.unsubscribe().catch(() => {})
    await sb.auth.signOut({ scope: 'local' }).catch(() => {})
  },
  report: async () => ok(await sb.rpc('admin_report')),
  // Phase 5: coins and gifts. The database checks every claim and order.
  rewards: async () => ok(await sb.rpc('rewards')),
  claim: async what => ok(await sb.rpc('claim_reward', { what })),
  redeem: async o => ok(await sb.rpc('redeem', { gift: o.item, gift_size: o.size || null, full_name: o.name, flat_no: o.flat, area: o.locality, district_name: o.district, pin_code: o.pin })),

  pushSupported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!VAPID,
  async sub() { return (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription() ?? null },
  async pushState() { return this.pushSupported() && Notification.permission === 'granted' && !!(await this.sub()) },
  async pushOn() {
    if (await Notification.requestPermission() !== 'granted') return false
    const reg = await navigator.serviceWorker.ready
    const raw = Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
    const s = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw })
    const { endpoint, keys } = s.toJSON()
    ok(await sb.rpc('save_push', { endpoint, p256dh: keys.p256dh, auth_key: keys.auth }))
    return true
  },
  async unsubscribe() { const s = await this.sub(); await s?.unsubscribe() },
  async pushOff() {
    const s = await this.sub()
    if (s) { ok(await sb.rpc('drop_push', { endpoint: s.endpoint })); await s.unsubscribe() }
  },
}
