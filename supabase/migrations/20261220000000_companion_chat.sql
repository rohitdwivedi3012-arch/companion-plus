-- Your Companion: how many chat messages each user has sent today (India time).
-- Only the counts are kept, never the messages. Only the companion function (service role) can use it.
create table private.chat_use (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  n int not null default 0 check (n >= 0),
  primary key (user_id, day)
);

-- Takes one message from today's allowance. Returns how many are left, or -1 when none were left.
create function private.chat_take(uid uuid, daily int) returns int
language plpgsql security definer set search_path = '' as $$
declare used int; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  insert into private.chat_use (user_id, day, n) values (uid, today, 1)
  on conflict (user_id, day) do update set n = private.chat_use.n + 1 where private.chat_use.n < daily
  returning n into used;
  if used is null then return -1; end if;
  -- Old days are not needed.
  delete from private.chat_use where user_id = uid and day < today - 7;
  return daily - used;
end $$;

-- Gives back a message when the AI call failed, so a failure doesn't use up the allowance.
create function private.chat_refund(uid uuid) returns void
language sql security definer set search_path = '' as $$
  update private.chat_use set n = greatest(n - 1, 0) where user_id = uid and day = (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Callable through the API only by the service role, so a user can't reset their own count.
create function public.chat_take(uid uuid, daily int) returns int language sql security definer set search_path = '' as $$ select private.chat_take(uid, daily) $$;
create function public.chat_refund(uid uuid) returns void language sql security definer set search_path = '' as $$ select private.chat_refund(uid) $$;
revoke all on function public.chat_take(uuid, int), public.chat_refund(uuid), private.chat_take(uuid, int), private.chat_refund(uuid) from public, anon, authenticated;
grant execute on function public.chat_take(uuid, int), public.chat_refund(uuid) to service_role;
