// Prepares secrets for one Supabase project. Nothing secret is printed.
// Usage: node scripts/setup.mjs <project-ref> <publishable-key> <app-url> <admin-email>
import { writeFileSync as w, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import * as webpush from 'web-push'
const [ref, key, app, email] = process.argv.slice(2)
if (!/^[a-z0-9]{20}$/.test(ref ?? '') || !/^(sb_publishable_|eyJ)/.test(key ?? '') || !/^https:\/\/[a-z0-9.-]+$/.test(app ?? '') || !/^[^\s'@]+@[^\s'@]+$/.test(email ?? '')) { console.error('Usage: node scripts/setup.mjs <project-ref> <publishable-key> <app-url> <admin-email>'); process.exit(1) }
if (existsSync('supabase/functions/.env')) { console.error('Already set up. Changing the keys would break every saved phone. Delete supabase/functions/.env first if you mean to.'); process.exit(1) }
const v = webpush.generateVAPIDKeys(), secret = randomBytes(32).toString('hex')
w('.env.local', `VITE_SUPABASE_URL=https://${ref}.supabase.co\nVITE_SUPABASE_KEY=${key}\nVITE_VAPID_PUBLIC_KEY=${v.publicKey}\n`)
w('supabase/functions/.env', `APP_URL=${app}\nVAPID_PUBLIC_KEY=${v.publicKey}\nVAPID_PRIVATE_KEY=${v.privateKey}\nCRON_SECRET=${secret}\n`)
w('supabase/admin.sql', `insert into private.admins (email) values ('${email.toLowerCase()}') on conflict do nothing;\n`)
w('supabase/cron.sql', `create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('${secret}', 'cron_secret');
select cron.schedule('send-reminders', '* * * * *', $$
  select net.http_post(
    url := 'https://${ref}.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb)
$$);
`)
console.log('Wrote .env.local, supabase/functions/.env, supabase/admin.sql and supabase/cron.sql (all kept out of git).')
