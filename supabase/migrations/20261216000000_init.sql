-- Companion+ schema. Every privacy rule is enforced here, not in the page.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Who may read the report. Filled by supabase/admin.sql.
create table private.admins (email text primary key check (email = lower(email)));

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  member_no int generated always as identity unique,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  adult_ok boolean not null check (adult_ok),
  consent_version int not null,
  created_at timestamptz not null default now()
);

-- Health entries: one private document per user. rev stops one device overwriting another.
create table public.entries (
  user_id uuid primary key default auth.uid() references public.profiles on delete cascade,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 300000),
  rev int not null default 1,
  updated_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  at time not null,
  days int[] not null check (cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]),
  tz text not null default 'Asia/Kolkata',
  show_name boolean not null default false,
  active boolean not null default true,
  last_sent date,
  created_at timestamptz not null default now()
);
create index on public.reminders (user_id);

-- A bad time zone would break the sender for everyone, so refuse it on the way in.
create function private.check_reminder() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.tz) then
    raise exception 'unknown time zone';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.reminders where user_id = new.user_id) >= 30 then
    raise exception 'too many reminders';
  end if;
  return new;
end $$;
create trigger check_reminder before insert or update of tz on public.reminders
  for each row execute function private.check_reminder();

-- Only real browser push services, so the sender can't be pointed at other servers.
create table public.push_subs (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100)
);
create index on public.push_subs (user_id);

-- Usage only. After an account is deleted user_id becomes null and only the number is left.
create table public.visits (
  id uuid primary key,
  member_no int not null,
  user_id uuid references public.profiles on delete set null,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seconds int not null default 0
);
create index on public.visits (user_id);
create index on public.visits (started_at);

alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subs enable row level security;
alter table public.visits enable row level security;

revoke all on public.profiles, public.entries, public.reminders, public.push_subs, public.visits from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (name, adult_ok, consent_version), update (name) on public.profiles to authenticated;
grant select, insert (data), update (data, rev, updated_at) on public.entries to authenticated;
grant select, delete, insert (label, at, days, tz, show_name, active), update (label, at, days, tz, show_name, active) on public.reminders to authenticated;

create policy own_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_all on public.entries for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_all on public.reminders for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- push_subs and visits have no policies: they are reached only through the functions below.

-- Records time on screen. The server clock caps what a page can claim.
create function public.visit_ping(visit uuid, secs int) returns void
language plpgsql security definer set search_path = '' as $$
declare me int;
begin
  select member_no into me from public.profiles where id = auth.uid();
  if me is null then raise exception 'no profile'; end if;
  insert into public.visits as v (id, member_no, user_id) values (visit, me, auth.uid())
  on conflict (id) do update set
    seconds = v.seconds + least(greatest(secs, 0), ceil(extract(epoch from now() - v.last_seen_at))::int + 2),
    last_seen_at = now()
  where v.user_id = auth.uid();
end $$;

create function public.save_push(endpoint text, p256dh text, auth_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'no profile'; end if;
  -- A shared phone has one endpoint: it follows whoever is signed in now.
  delete from public.push_subs s where s.endpoint = save_push.endpoint;
  insert into public.push_subs values (save_push.endpoint, auth.uid(), save_push.p256dh, save_push.auth_key);
end $$;

create function public.drop_push(endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subs s where s.endpoint = drop_push.endpoint and s.user_id = auth.uid();
$$;

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Admin means: signed in through Google with a listed address. Checked in the auth tables, not the page.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
    join private.admins a on a.email = lower(u.email) and a.email = lower(i.identity_data->>'email')
    where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;

-- The report: names and usage. It never touches entries or reminders.
create function public.admin_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not found' using errcode = '42501'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(m order by m.last_seen desc) from (
      select coalesce(p.member_no, v.member_no) as no, p.name,
        case when p.id is null then 'Deleted user'
             when coalesce(v.last_seen, p.created_at) < now() - interval '14 days' then 'Dropped user'
             else 'Active' end as status,
        p.created_at as joined, coalesce(v.last_seen, p.created_at) as last_seen,
        coalesce(v.visits, 0) as visits, coalesce(v.seconds, 0) as seconds
      from public.profiles p
      full join (select member_no, max(last_seen_at) last_seen, count(*) visits, sum(seconds) seconds
                 from public.visits group by member_no) v on v.member_no = p.member_no) m), '[]'),
    'visits', coalesce((select jsonb_agg(x order by x.started desc) from (
      select v.member_no as no, p.name, v.started_at as started, v.seconds
      from public.visits v left join public.profiles p on p.id = v.user_id
      order by v.started_at desc limit 5000) x), '[]'));
end $$;

-- Claims reminders that are due now, so each is sent once a day at most.
create function public.claim_due_reminders()
returns table (label text, at time, show_name boolean, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  with due as (
    update public.reminders r set last_sent = (now() at time zone r.tz)::date
    where r.active
      and extract(dow from now() at time zone r.tz)::int = any (r.days)
      and (now() at time zone r.tz)::time >= r.at
      and (now() at time zone r.tz)::time - r.at < interval '10 minutes'
      and r.last_sent is distinct from (now() at time zone r.tz)::date
    returning r.user_id, r.label, r.at, r.show_name)
  select d.label, d.at, d.show_name, s.endpoint, s.p256dh, s.auth
  from due d join public.push_subs s on s.user_id = d.user_id;
$$;

create function public.forget_push(dead text[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = any (dead);
$$;

revoke all on function public.visit_ping(uuid, int), public.save_push(text, text, text), public.drop_push(text),
  public.delete_account(), public.admin_report(), public.claim_due_reminders(), public.forget_push(text[])
  from public, anon, authenticated;
grant execute on function public.visit_ping(uuid, int), public.save_push(text, text, text), public.drop_push(text),
  public.delete_account(), public.admin_report() to authenticated;
grant execute on function public.claim_due_reminders(), public.forget_push(text[]) to service_role;
