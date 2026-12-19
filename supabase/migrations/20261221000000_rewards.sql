-- Phase 5: rewards. Each activity gives 10 coins, at most once a month (India time). 50 coins buy a gift.
-- The database checks the activity in the user's own saved entries and works out the balance itself,
-- so nobody can give themselves coins from the browser.

create table private.reward_claims (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('period', 'three', 'appt')),
  month text not null check (month ~ '^\d{4}-\d\d$'),
  at timestamptz not null default now(),
  primary key (user_id, kind, month)
);

-- The gifts. The owner changes stock in the database; none in stock shows as Unavailable.
create table public.gift_items (
  id text primary key,
  name text not null,
  about text not null,
  stock int not null check (stock >= 0),
  sort int not null
);
insert into public.gift_items (id, name, about, stock, sort) values
  ('mug', 'Coffee mug', 'A ceramic mug for your morning chai or coffee.', 40, 1),
  ('watch', 'Wrist watch', 'A slim watch with a soft strap.', 0, 2),
  ('chocolates', 'Chocolate hamper', 'A box of assorted chocolates.', 30, 3),
  ('apparel', 'Cotton T-shirt', 'A soft cotton T-shirt in your size.', 25, 4);

-- Gift orders with the delivery address. A user sees only her own; the owner sees them in the database.
-- They are never in the admin report. Deleting the account deletes them.
create table public.gift_orders (
  id bigint generated always as identity primary key,
  ref text not null unique,
  user_id uuid not null references auth.users on delete cascade,
  item text not null references public.gift_items,
  size text check (size in ('S', 'M', 'L', 'XL', 'XXL')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  flat text not null check (char_length(btrim(flat)) between 1 and 80),
  locality text not null check (char_length(btrim(locality)) between 1 and 120),
  district text not null check (char_length(btrim(district)) between 1 and 80),
  pin text not null check (pin ~ '^[1-9][0-9]{5}$'),
  coins int not null default 50,
  status text not null default 'Placed',
  created_at timestamptz not null default now(),
  check ((item = 'apparel') = (size is not null))
);
create index on public.gift_orders (user_id);

alter table private.reward_claims enable row level security;
alter table public.gift_items enable row level security;
alter table public.gift_orders enable row level security;
revoke all on public.gift_items, public.gift_orders from public, anon, authenticated;
grant select on public.gift_items to authenticated;
grant select on public.gift_orders to authenticated;
create policy everyone_reads on public.gift_items for select to authenticated using (true);
create policy own_select on public.gift_orders for select to authenticated using (user_id = (select auth.uid()));

-- 10 for every claim, less what gifts cost.
create function private.coins(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select (select count(*) from private.reward_claims where user_id = uid)::int * 10
       - coalesce((select sum(coins) from public.gift_orders where user_id = uid), 0)::int
$$;

-- An array from the user's entries, or an empty one if it isn't an array.
create function private.list(d jsonb, k text) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(d -> k) = 'array' then d -> k else '[]'::jsonb end
$$;

-- The coins, this month's earned activities, the gifts and the user's orders.
create function public.rewards() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM');
begin
  if uid is null then raise exception 'not signed in'; end if;
  return jsonb_build_object(
    'coins', private.coins(uid),
    'month', m,
    'earned', coalesce((select jsonb_agg(c.kind order by c.kind) from private.reward_claims c where c.user_id = uid and c.month = m), '[]'::jsonb),
    'items', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'about', g.about, 'available', g.stock > 0) order by g.sort) from public.gift_items g),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('ref', o.ref, 'item', o.item, 'size', o.size, 'status', o.status, 'at', o.created_at) order by o.created_at desc)
      from public.gift_orders o where o.user_id = uid), '[]'::jsonb));
end $$;

-- Gives 10 coins for an activity done this month, once a month:
--   period: a period start logged in this month
--   three:  a period start logged in each of the 3 months before this one
--   appt:   an appointment booked this month
create function public.claim_reward(what text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  t timestamp := now() at time zone 'Asia/Kolkata';
  m text := to_char(t, 'YYYY-MM');
  d jsonb; done boolean; n int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select e.data into d from public.entries e where e.user_id = uid;
  d := coalesce(d, '{}'::jsonb);
  done := case what
    when 'period' then exists (select 1 from jsonb_array_elements_text(private.list(d, 'periods')) p
      where p like m || '-__' and p <= to_char(t, 'YYYY-MM-DD'))
    when 'three' then (select count(distinct left(p, 7)) from jsonb_array_elements_text(private.list(d, 'periods')) p
      where left(p, 7) in (to_char(date_trunc('month', t) - interval '1 month', 'YYYY-MM'),
                           to_char(date_trunc('month', t) - interval '2 months', 'YYYY-MM'),
                           to_char(date_trunc('month', t) - interval '3 months', 'YYYY-MM'))) = 3
    when 'appt' then exists (select 1 from jsonb_array_elements(private.list(d, 'appts')) a
      where jsonb_typeof(a) = 'object' and a ->> 'made' like m || '-__')
  end;
  if done is null then raise exception 'unknown reward'; end if;
  if not done then return jsonb_build_object('awarded', false, 'coins', private.coins(uid)); end if;
  insert into private.reward_claims (user_id, kind, month) values (uid, what, m) on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('awarded', n = 1, 'coins', private.coins(uid));
end $$;

-- Spends 50 coins on a gift in stock and saves the delivery address. One at a time per user.
create function public.redeem(gift text, gift_size text, full_name text, flat_no text, area text, district_name text, pin_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  perform pg_advisory_xact_lock(hashtext('redeem:' || uid::text));
  if private.coins(uid) < 50 then return jsonb_build_object('error', 'coins'); end if;
  if (gift = 'apparel') <> (gift_size is not null) then return jsonb_build_object('error', 'size'); end if;
  if btrim(coalesce(pin_code, '')) !~ '^[1-9][0-9]{5}$' then return jsonb_build_object('error', 'pin'); end if;
  update public.gift_items set stock = stock - 1 where id = gift and stock > 0;
  if not found then return jsonb_build_object('error', 'unavailable'); end if;
  r := 'GF-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.gift_orders (ref, user_id, item, size, name, flat, locality, district, pin)
  values (r, uid, gift, gift_size, btrim(full_name), btrim(flat_no), btrim(area), btrim(district_name), btrim(pin_code));
  return jsonb_build_object('ref', r, 'coins', private.coins(uid));
end $$;

revoke all on function private.coins(uuid), private.list(jsonb, text), public.rewards(), public.claim_reward(text),
  public.redeem(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.rewards(), public.claim_reward(text), public.redeem(text, text, text, text, text, text, text) to authenticated;
