// Your Companion: answers logged-in users about physical health, mental health and periods.
// The Anthropic key is a Supabase secret (ANTHROPIC_API_KEY) and never reaches the page.
// Nothing said in the chat is stored: only a count of messages per user per day.
import { createClient } from 'npm:@supabase/supabase-js@2'
import Anthropic from 'npm:@anthropic-ai/sdk'
import { MODEL, DAILY, SYSTEM, OFF_TOPIC, validMessages } from '../_shared/chat.js'

const env = (k: string) => Deno.env.get(k) ?? ''
const keys = env('SUPABASE_SECRET_KEYS')
const db = createClient(env('SUPABASE_URL'), (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const ai = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), maxRetries: 1, timeout: 45_000 })
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'bad' }, 405)

  // Only a signed-in user who has finished joining (has a profile) may chat.
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } }
  const uid = who?.user?.id
  if (!uid) return reply({ error: 'login' }, 401)
  const { data: profile } = await db.from('profiles').select('id').eq('id', uid).maybeSingle()
  if (!profile) return reply({ error: 'login' }, 401)

  let messages
  try { messages = (await req.json())?.messages } catch { return reply({ error: 'bad' }, 400) }
  if (!validMessages(messages)) return reply({ error: 'bad' }, 400)

  const take = await db.rpc('chat_take', { uid, daily: DAILY })
  if (take.error) { console.error(take.error); return reply({ error: 'server' }, 500) }
  if (take.data < 0) return reply({ error: 'limit', left: 0 }, 429)

  try {
    const r = await ai.messages.create({
      model: MODEL,
      max_tokens: 2048,
      output_config: { effort: 'low' },
      system: SYSTEM,
      messages: messages.map((m: { role: 'user' | 'assistant', content: string }) => ({ role: m.role, content: m.content })),
    })
    // A safety refusal gets the same polite answer as an off-topic question.
    const text = r.stop_reason === 'refusal' ? OFF_TOPIC
      : r.content.flatMap(b => b.type === 'text' ? [b.text] : []).join('').trim() || OFF_TOPIC
    return reply({ reply: text, left: take.data })
  } catch (e) {
    await db.rpc('chat_refund', { uid })
    if (e instanceof Anthropic.RateLimitError) console.error('rate limited')
    else if (e instanceof Anthropic.AuthenticationError) console.error('ANTHROPIC_API_KEY is missing or wrong')
    else if (e instanceof Anthropic.APIError) console.error(`API error ${e.status}`, e.message)
    else console.error(e)
    return reply({ error: 'ai' }, 502)
  }
})
