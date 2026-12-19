# Companion+ setup

Try it without any accounts: `npm run demo`, then open the address it prints. Demo data stays in that browser tab.

## Order of work
1. **Log in** in a terminal: `npx supabase login` and `vercel login`.
2. **Supabase:** create a project (the Mumbai region is closest to India).
3. **Vercel:** create the project to get the app's address, such as `https://companion-plus.vercel.app`.
4. **Google Cloud** (console.cloud.google.com, Google Auth Platform):
   - Branding: app name Companion+. Audience: External.
   - Clients: create one of type Web application.
     - Authorized JavaScript origin: the app's address
     - Authorized redirect URI: copy it from Supabase > Authentication > Sign In / Providers > Google. It looks like `https://<project-ref>.supabase.co/auth/v1/callback`
   - Paste the client ID and secret into that same Supabase page yourself. Never put the secret in this folder or in a chat.
   - While Audience is in testing mode, only the test users you list can log in.
5. **Supabase > Authentication:**
   - URL Configuration: set Site URL to the app's address, and add `<address>/` and `<address>/admin` as redirect URLs.
   - Sign In / Providers: turn **Email** on and **Confirm email** off. Username accounts log in through it with a hidden address, so no email is ever sent. Google stays on too.
6. **Create the keys:** `node scripts/setup.mjs <project-ref> <publishable-key> <app-address> <admin-email>`
7. **Database and reminders:**
   ```
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   npx supabase db query --remote --file supabase/admin.sql
   npx supabase secrets set --env-file supabase/functions/.env
   npx supabase functions deploy send-reminders
   npx supabase functions deploy account
   npx supabase secrets set ANTHROPIC_API_KEY=<your key>   # type it yourself; never in a file in this folder
   npx supabase functions deploy companion
   npx supabase db query --remote --file supabase/cron.sql
   ```
8. **Vercel:** add the three `VITE_` values from `.env.local` as environment variables, then `vercel deploy --prod`.

## Check on the live site before inviting anyone
- Sign up with a username, log out, log in again. Try Forgot your Username? and Forgot your password?
- Three wrong passwords must lock that username for 15 minutes.
- Log in as a normal user. `/admin` must say "Page not found".
- Log in with the admin Google account. `/admin` must show the report.
- With two accounts, confirm neither sees the other's entries.
- Set a reminder two minutes ahead, close the app and wait. Try Android and iPhone.
- Delete a test account. It must show as "Deleted user" with no name.
- Open Your Companion: ask about periods, then about cricket (it must refuse), and check the Tele‑MANAS box shows.
- Ask a gynaecologist to review `src/content.js` and `judge()` in `src/logic.js`.

## Tests
`npm test` covers the check, the sign-up rules, the database privacy rules and username accounts (lockouts, answers, resets, admin settings). `npm run test:ui -- <folder>` walks through the app and saves screenshots.
