-- A user counts as dropped after 30 days without opening the app (was 14).
create or replace function public.admin_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not found' using errcode = '42501'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(m order by m.last_seen desc) from (
      select coalesce(p.member_no, v.member_no) as no, p.name, p.username,
        case when p.id is null then 'Deleted user'
             when coalesce(v.last_seen, p.created_at) < now() - interval '30 days' then 'Dropped user'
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
