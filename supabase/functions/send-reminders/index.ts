// Runs every minute from pg_cron. Sends each due reminder to the user's devices.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const env = (k: string) => Deno.env.get(k) ?? ''
const keys = env('SUPABASE_SECRET_KEYS')
const db = createClient(env('SUPABASE_URL'), (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY'))
webpush.setVapidDetails(env('APP_URL'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

const clock = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

Deno.serve(async (req) => {
  const secret = env('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Not found', { status: 404 })

  const { data, error } = await db.rpc('claim_due_reminders')
  if (error) { console.error(error.message); return new Response('error', { status: 500 }) }

  const dead: string[] = []
  let sent = 0
  await Promise.all((data ?? []).map(async (r: any) => {
    const body = r.show_name ? `${r.label}, ${clock(r.at)}` : `Your reminder for ${clock(r.at)}`
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify({ body }), { TTL: 3600, urgency: 'high' })
      sent++
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410) dead.push(r.endpoint)
      else console.error('push failed', e.statusCode ?? 'unknown')
    }
  }))
  if (dead.length) await db.rpc('forget_push', { dead })
  return Response.json({ sent, removed: dead.length })
})
