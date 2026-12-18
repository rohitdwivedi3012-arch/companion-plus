-- Username and password accounts, security questions and lockouts.
-- Passwords are hashed by Supabase Auth (bcrypt) and answers here with pgcrypto. Neither is ever sent back.
create extension if not exists pgcrypto with schema extensions;

-- A random key that turns a username into the account's hidden login address. Nobody can work the
-- address out without it, so the only way to log in with a password is through acct_login and its lock.
create table private.keys (id boolean primary key default true check (id), mail_key bytea not null default extensions.gen_random_bytes(32));
insert into private.keys default values;

-- Username accounts: the name in the report is the username. Google accounts leave both empty.
alter table public.profiles
  add column username text check (username ~ '^[A-Za-z0-9]{8,20}$' and username !~ '[0-9]{10}'),
  add column email text check (char_length(email) <= 254 and email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  add constraint name_is_username check (username is null or name = username);
-- Case counts when logging in, but two people can't have names that differ only in capitals.
create unique index profiles_username_any_case on public.profiles (lower(username));
create unique index profiles_email_once on public.profiles (email);

-- Only Google accounts make their own profile. Username accounts get theirs from the account function.
create function public.is_google_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.identities i where i.user_id = auth.uid() and i.provider = 'google');
$$;
drop policy own_insert on public.profiles;
create policy own_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()) and (select public.is_google_user()));

-- Questions can be added by the admin but never changed or removed, so saved answers always match.
create table public.security_questions (
  id int generated always as identity primary key,
  text text not null check (char_length(btrim(text)) between 5 and 120),
  built_in boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index security_questions_once on public.security_questions (lower(btrim(text)));
insert into public.security_questions (text, built_in) values
  ('What is your pet name?', true),
  ('What is the name of your school?', true),
  ('What is the name of your favorite food?', true),
  ('What is your birth month?', true),
  ('What is the name of your favorite teacher?', true);
create function private.keep_questions() returns trigger language plpgsql as $$
begin raise exception 'security questions can''t be changed or removed'; end $$;
create trigger keep_questions before update or delete on public.security_questions
  for each statement execute function private.keep_questions();
alter table public.security_questions enable row level security;
revoke all on public.security_questions from anon, authenticated;

-- How many questions a new user answers. People who already signed up keep the answers they gave.
create table private.settings (id boolean primary key default true check (id), answers_required int not null default 2 check (answers_required between 1 and 5));
insert into private.settings default values;

create table private.answers (
  user_id uuid not null references public.profiles on delete cascade,
  question_id int not null references public.security_questions,
  answer_hash text not null,
  primary key (user_id, question_id)
);

-- Three wrong tries lock that login or recovery for 15 minutes.
create table private.attempts (kind text not null, key text not null, fails int not null default 0, locked_until timestamptz, primary key (kind, key));
create table private.resets (token_hash text primary key, user_id uuid not null references auth.users on delete cascade, expires_at timestamptz not null);
create index on private.resets (user_id);

create function private.norm(a text) returns text language sql immutable as $$ select lower(regexp_replace(btrim(a), '\s+', ' ', 'g')) $$;

create function private.hidden_email(u text) returns text
language sql stable security definer set search_path = '' as $$
  select left(encode(extensions.hmac(convert_to(u, 'UTF8'), k.mail_key, 'sha256'), 'hex'), 40) || '@users.companionplus.invalid' from private.keys k;
$$;

-- Minutes left on a lock, 0 when open.
create function private.locked(k text, v text) returns int language sql stable set search_path = '' as $$
  select coalesce((select ceil(extract(epoch from a.locked_until - now()) / 60)::int from private.attempts a where a.kind = k and a.key = v and a.locked_until > now()), 0);
$$;
-- Records a wrong try. Returns the tries left, 0 when it has just locked.
create function private.failed(k text, v text) returns int language plpgsql set search_path = '' as $$
declare n int;
begin
  insert into private.attempts as a (kind, key, fails) values (k, v, 1)
  on conflict (kind, key) do update set
    fails = case when a.locked_until <= now() then 1 else a.fails + 1 end,
    locked_until = case when a.locked_until <= now() then null else a.locked_until end
  returning fails into n;
  if n >= 3 then
    update private.attempts set locked_until = now() + interval '15 minutes' where kind = k and key = v;
    return 0;
  end if;
  return 3 - n;
end $$;
create function private.passed(k text, v text) returns void language sql set search_path = '' as $$
  delete from private.attempts where kind = k and key = v;
$$;
create function private.refused(k text, v text) returns jsonb language plpgsql set search_path = '' as $$
declare n int := private.failed(k, v);
begin
  return case when n = 0 then jsonb_build_object('error', 'locked', 'minutes', 15) else jsonb_build_object('error', 'wrong', 'left', n) end;
end $$;

/* ---------- for the sign-up page, before anyone is logged in ---------- */
create function public.signup_options() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('required', (select answers_required from private.settings),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'text', q.text) order by q.id) from public.security_questions q), '[]'));
$$;

create function public.username_free(u text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles p where lower(p.username) = lower(u));
$$;

-- Checks the lock and the password. Only then hands back the hidden address the page signs in with.
create function public.acct_login(u text, pw text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m int; ok boolean;
begin
  if u is null or u !~ '^[A-Za-z0-9]{1,20}$' or pw is null or pw = '' then return jsonb_build_object('error', 'wrong', 'left', 3); end if;
  m := private.locked('login', u);
  if m > 0 then return jsonb_build_object('error', 'locked', 'minutes', m); end if;
  select x.encrypted_password = extensions.crypt(pw, x.encrypted_password) into ok
    from public.profiles p join auth.users x on x.id = p.id
    where p.username = u and x.encrypted_password like '$2%';
  if ok is not true then return private.refused('login', u); end if;
  perform private.passed('login', u);
  return jsonb_build_object('email', private.hidden_email(u));
end $$;

-- Forgot username starts from the email, forgot password from the username.
create function private.find(kind text, v text) returns uuid language sql stable set search_path = '' as $$
  select p.id from public.profiles p where p.username is not null and
    case kind when 'email' then p.email = lower(btrim(v)) when 'username' then p.username = v end;
$$;
create function private.key_for(kind text, v text) returns text language sql immutable as $$
  select case kind when 'email' then lower(btrim(v)) else v end;
$$;

create function public.acct_questions(kind text, v text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m int; uid uuid;
begin
  if kind not in ('email', 'username') or v is null or char_length(v) > 254 then return jsonb_build_object('error', 'unknown'); end if;
  m := private.locked('forgot-' || kind, private.key_for(kind, v));
  if m > 0 then return jsonb_build_object('error', 'locked', 'minutes', m); end if;
  uid := private.find(kind, v);
  if uid is null then return jsonb_build_object('error', 'unknown'); end if;
  return jsonb_build_object('questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'text', q.text) order by q.id)
    from private.answers a join public.security_questions q on q.id = a.question_id where a.user_id = uid), '[]'));
end $$;

-- given: {"<question id>": "answer"}. Every saved answer must match.
create function public.acct_answers(kind text, v text, given jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m int; uid uuid; k text; t text;
begin
  if kind not in ('email', 'username') or v is null or char_length(v) > 254 or jsonb_typeof(given) is distinct from 'object' then return jsonb_build_object('error', 'unknown'); end if;
  k := private.key_for(kind, v);
  m := private.locked('forgot-' || kind, k);
  if m > 0 then return jsonb_build_object('error', 'locked', 'minutes', m); end if;
  uid := private.find(kind, v);
  if uid is null then return jsonb_build_object('error', 'unknown'); end if;
  if exists (select 1 from private.answers a where a.user_id = uid and
      coalesce(a.answer_hash = extensions.crypt(private.norm(given ->> a.question_id::text), a.answer_hash), false) = false) then
    return private.refused('forgot-' || kind, k);
  end if;
  perform private.passed('forgot-' || kind, k);
  if kind = 'email' then return jsonb_build_object('username', (select username from public.profiles where id = uid)); end if;
  t := encode(extensions.gen_random_bytes(24), 'hex');
  delete from private.resets where user_id = uid;
  insert into private.resets values (encode(extensions.digest(t, 'sha256'), 'hex'), uid, now() + interval '10 minutes');
  return jsonb_build_object('token', t);
end $$;

/* ---------- for the account function only (service role) ---------- */
create function public.acct_signup_check(u text, mail text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where lower(p.username) = lower(u)) then return jsonb_build_object('error', 'username_taken'); end if;
  if exists (select 1 from public.profiles p where p.email = lower(btrim(mail))) then return jsonb_build_object('error', 'email_taken'); end if;
  return jsonb_build_object('email', private.hidden_email(u));
end $$;

-- answers: {"<question id>": "answer"}, as many as the admin asks for, up to 5.
create function public.acct_register(uid uuid, u text, mail text, answers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if jsonb_typeof(answers) is distinct from 'object' then raise exception 'bad answers'; end if;
  select count(*) into n from jsonb_each_text(answers);
  if n < (select answers_required from private.settings) or n > 5 then raise exception 'wrong number of answers'; end if;
  if exists (select 1 from jsonb_each_text(answers) e where e.key !~ '^[0-9]{1,9}$' or char_length(private.norm(e.value)) not between 1 and 60
      or not exists (select 1 from public.security_questions q where q.id = e.key::int)) then
    raise exception 'bad answers';
  end if;
  insert into public.profiles (id, name, username, email, adult_ok, consent_version) values (uid, u, u, lower(btrim(mail)), true, 2);
  insert into private.answers select uid, e.key::int, extensions.crypt(private.norm(e.value), extensions.gen_salt('bf')) from jsonb_each_text(answers) e;
end $$;

-- Uses up a reset token. Returns the user only if the token is fresh and belongs to that username.
create function public.acct_take_reset(token text, u text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid; ends timestamptz;
begin
  delete from private.resets r where r.token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
    returning r.user_id, r.expires_at into uid, ends;
  if uid is null or ends < now() then return null; end if;
  if not exists (select 1 from public.profiles p where p.id = uid and p.username = u) then return null; end if;
  return uid;
end $$;

/* ---------- admin ---------- */
create function public.admin_add_question(q text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.security_questions (text) values (btrim(q));
end $$;

create function public.admin_set_required(n int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not found' using errcode = '42501'; end if;
  if n < 1 or n > least(5, (select count(*) from public.security_questions)) then raise exception 'between 1 and 5'; end if;
  update private.settings set answers_required = n;
end $$;

-- The report, now with usernames, registration dates, whether a password is set, and the questions.
create or replace function public.admin_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not found' using errcode = '42501'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(m order by m.last_seen desc) from (
      select coalesce(p.member_no, v.member_no) as no, p.name, p.username,
        case when p.id is null then 'Deleted user'
             when coalesce(v.last_seen, p.created_at) < now() - interval '14 days' then 'Dropped user'
             else 'Active' end as status,
        p.created_at as joined, coalesce(v.last_seen, p.created_at) as last_seen,
        coalesce(v.visits, 0) as visits, coalesce(v.seconds, 0) as seconds,
        coalesce(x.encrypted_password like '$2%', false) as password_set
      from public.profiles p
      left join auth.users x on x.id = p.id
      full join (select member_no, max(last_seen_at) last_seen, count(*) visits, sum(seconds) seconds
                 from public.visits group by member_no) v on v.member_no = p.member_no) m), '[]'),
    'visits', coalesce((select jsonb_agg(x order by x.started desc) from (
      select v.member_no as no, p.name, v.started_at as started, v.seconds
      from public.visits v left join public.profiles p on p.id = v.user_id
      order by v.started_at desc limit 5000) x), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'text', q.text, 'built_in', q.built_in) order by q.id) from public.security_questions q), '[]'),
    'required', (select answers_required from private.settings));
end $$;

revoke all on function public.is_google_user(), public.signup_options(), public.username_free(text), public.acct_login(text, text),
  public.acct_questions(text, text), public.acct_answers(text, text, jsonb), public.acct_signup_check(text, text),
  public.acct_register(uuid, text, text, jsonb), public.acct_take_reset(text, text), public.admin_add_question(text), public.admin_set_required(int)
  from public, anon, authenticated;
grant execute on function public.signup_options(), public.username_free(text), public.acct_login(text, text),
  public.acct_questions(text, text), public.acct_answers(text, text, jsonb) to anon, authenticated;
grant execute on function public.is_google_user(), public.admin_add_question(text), public.admin_set_required(int) to authenticated;
grant execute on function public.acct_signup_check(text, text), public.acct_register(uuid, text, text, jsonb), public.acct_take_reset(text, text) to service_role;
