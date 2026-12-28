-- Admin password lockout (API-AUTH-08): five wrong passwords lock the email for 15 minutes.
-- Contract: API_CONTRACT_M1.md ("Database"): email pk, failed_count, locked_until, updated_at.
-- Service role only.

create table public.admin_login_attempts (
  email text primary key check (email = lower(email)),
  failed_count integer not null default 0 check (failed_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.admin_login_attempts enable row level security;
-- No policies: RLS denies every client role. The API uses the service role.
revoke all on public.admin_login_attempts from anon, authenticated;

-- Records one wrong password atomically (concurrent attempts cannot skip the lock).
-- An expired lock starts a fresh count. Reaching p_max sets locked_until.
create or replace function public.record_admin_login_failure(
  p_email text,
  p_max integer default 5,
  p_lock_minutes integer default 15
)
returns public.admin_login_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.admin_login_attempts;
begin
  insert into public.admin_login_attempts (email)
  values (lower(p_email))
  on conflict (email) do nothing;

  select * into v
  from public.admin_login_attempts
  where email = lower(p_email)
  for update;

  if v.locked_until is not null and v.locked_until <= now() then
    v.failed_count := 0;
    v.locked_until := null;
  end if;

  v.failed_count := v.failed_count + 1;
  if v.failed_count >= p_max then
    v.locked_until := now() + make_interval(mins => p_lock_minutes);
  end if;
  v.updated_at := now();

  update public.admin_login_attempts
  set failed_count = v.failed_count,
      locked_until = v.locked_until,
      updated_at = v.updated_at
  where email = v.email;

  return v;
end;
$$;

revoke all on function public.record_admin_login_failure(text, integer, integer) from public, anon, authenticated;
grant execute on function public.record_admin_login_failure(text, integer, integer) to service_role;
