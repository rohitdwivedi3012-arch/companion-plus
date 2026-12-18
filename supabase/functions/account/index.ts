// Creates username accounts and resets passwords. Both need the service role, so they run here.
// The rules are checked again here: the page's checks only help the user.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { usernameRules, passwordRules, passes, emailOk, answerOk } from '../_shared/rules.js'

const env = (k: string) => Deno.env.get(k) ?? ''
const keys = env('SUPABASE_SECRET_KEYS')
const db = createClient(env('SUPABASE_URL'), (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } })
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max

// deno-lint-ignore no-explicit-any
async function signup(b: any) {
  const { username: u, password: p, email: m, answers: a } = b
  if (!str(u, 40) || !str(p, 100) || !str(m, 254) || !a || typeof a !== 'object' || Array.isArray(a)) return { error: 'bad' }
  if (!passes(usernameRules(u)) || !passes(passwordRules(p, u)) || !emailOk(m) || !Object.values(a).every(answerOk)) return { error: 'rules' }
  if (b.adult !== true || b.agree !== true) return { error: 'consent' }
  const c = await db.rpc('acct_signup_check', { u, mail: m })
  if (c.error) throw c.error
  if (c.data.error) return c.data
  const made = await db.auth.admin.createUser({ email: c.data.email, password: p, email_confirm: true })
  if (made.error) { if (made.error.code === 'email_exists') return { error: 'username_taken' }; throw made.error }
  const r = await db.rpc('acct_register', { uid: made.data.user.id, u, mail: m, answers: a })
  if (r.error) {
    await db.auth.admin.deleteUser(made.data.user.id)
    if (r.error.code === '23505') return { error: /email/.test(r.error.message) ? 'email_taken' : 'username_taken' }
    return { error: 'rules' }
  }
  return { email: c.data.email }
}

// deno-lint-ignore no-explicit-any
async function reset(b: any) {
  const { username: u, token: t, password: p } = b
  if (!str(u, 40) || !str(t, 100) || !str(p, 100)) return { error: 'bad' }
  if (!passes(passwordRules(p, u))) return { error: 'rules' }
  const r = await db.rpc('acct_take_reset', { token: t, u })
  if (r.error) throw r.error
  if (!r.data) return { error: 'expired' }
  const s = await db.auth.admin.updateUserById(r.data, { password: p })
  if (s.error) throw s.error
  return { ok: true }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'bad' }, 405)
  try {
    const b = await req.json()
    if (b?.action === 'signup') return reply(await signup(b))
    if (b?.action === 'reset') return reply(await reset(b))
    return reply({ error: 'bad' }, 400)
  } catch (e) { console.error(e); return reply({ error: 'server' }, 500) }
})
