-- Staff list in one query (ADM-STF, ADM-AUTH-04): profile fields and whether each person
-- has a verified authenticator, instead of one Supabase Auth call per staff member.
-- Reads auth.mfa_factors, so it is service role only.

create or replace function public.staff_directory()
returns table (
  user_id uuid,
  staff_role text,
  created_at timestamptz,
  full_name text,
  email text,
  mfa_enrolled boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.user_id,
    s.staff_role,
    s.created_at,
    p.full_name,
    p.email,
    exists (
      select 1
      from auth.mfa_factors f
      where f.user_id = s.user_id
        and f.factor_type::text = 'totp'
        and f.status::text = 'verified'
    ) as mfa_enrolled
  from public.staff_members s
  join public.profiles p on p.id = s.user_id
  order by s.created_at, s.user_id;
$$;

revoke all on function public.staff_directory() from public, anon, authenticated;
grant execute on function public.staff_directory() to service_role;
