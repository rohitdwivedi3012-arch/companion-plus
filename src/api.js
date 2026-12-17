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
  profile: async () => ok(await sb.from('profiles').select('name,member_no').maybeSingle()),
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
