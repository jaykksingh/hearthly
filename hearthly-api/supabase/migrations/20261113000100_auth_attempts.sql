-- Replaces the admin password lockout from 20261112000500_admin_login_attempts with one
-- counter for passwords and two-step codes. Migrations are never edited once committed;
-- changes always come as a new version like this one.
--
-- Rules (API-AUTH-08): five wrong passwords (or codes) lock for 15 minutes.
-- - The database is the only clock: lock state is computed here with now().
-- - Parallel attempts cannot get past the limit: an attempt is reserved (counted) BEFORE
--   the password or code is checked, under a row lock. At most p_max attempts can be in
--   flight or failed; the next one locks the key. A success clears the counter; an
--   attempt that never reached the check (provider down, rate limited) is refunded.
-- - `key` is opaque: `password:<sha256 of the email>` or `totp:<user id>`, so no email
--   typed by someone without an account is stored. Service role only.

drop function if exists public.record_admin_login_failure(text, integer, integer);
drop table if exists public.admin_login_attempts;

create table public.auth_attempts (
  key text primary key check (char_length(key) between 3 and 200),
  -- Attempts counted since the last success or lock expiry, including ones in flight.
  attempt_count integer not null default 0 check (attempt_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create index auth_attempts_updated_at_idx on public.auth_attempts (updated_at);

alter table public.auth_attempts enable row level security;
revoke all on public.auth_attempts from anon, authenticated;

-- State of a row as JSON: { allowed, locked, locked_until, attempt_count, attempts_left }.
create or replace function public.auth_attempt_json(
  v public.auth_attempts,
  p_max integer,
  p_allowed boolean
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'allowed', p_allowed,
    'locked', coalesce(v.locked_until > now(), false),
    'locked_until', case when v.locked_until > now() then v.locked_until end,
    'attempt_count', coalesce(v.attempt_count, 0),
    'attempts_left',
      case when v.locked_until > now() then 0
           else greatest(p_max - coalesce(v.attempt_count, 0), 0) end
  );
$$;

-- Reserves one attempt. allowed=false when the key is locked, or when this attempt would
-- go past p_max (which locks the key: more than p_max attempts at once is an attack).
create or replace function public.begin_auth_attempt(
  p_key text,
  p_max integer default 5,
  p_lock_minutes integer default 15
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.auth_attempts;
begin
  -- Keep the table small: drop rows idle for a day whose lock (if any) has passed.
  delete from public.auth_attempts
  where updated_at < now() - interval '1 day'
    and (locked_until is null or locked_until < now());

  insert into public.auth_attempts (key) values (p_key) on conflict (key) do nothing;
  select * into v from public.auth_attempts where key = p_key for update;

  if v.locked_until is not null and v.locked_until <= now() then
    v.attempt_count := 0;
    v.locked_until := null;
  end if;

  if v.locked_until is not null then
    return public.auth_attempt_json(v, p_max, false);
  end if;

  v.attempt_count := v.attempt_count + 1;
  if v.attempt_count > p_max then
    v.locked_until := now() + make_interval(mins => p_lock_minutes);
  end if;

  update public.auth_attempts
  set attempt_count = v.attempt_count, locked_until = v.locked_until, updated_at = now()
  where key = p_key;

  return public.auth_attempt_json(v, p_max, v.locked_until is null);
end;
$$;

-- The reserved attempt failed (wrong password or code). It is already counted; reaching
-- p_max locks the key.
create or replace function public.record_auth_failure(
  p_key text,
  p_max integer default 5,
  p_lock_minutes integer default 15
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.auth_attempts;
begin
  select * into v from public.auth_attempts where key = p_key for update;
  if not found then
    -- Should not happen (begin_auth_attempt creates the row); count it anyway.
    insert into public.auth_attempts (key, attempt_count) values (p_key, 1)
    returning * into v;
  end if;
  if v.attempt_count >= p_max and (v.locked_until is null or v.locked_until <= now()) then
    v.locked_until := now() + make_interval(mins => p_lock_minutes);
    update public.auth_attempts
    set locked_until = v.locked_until, updated_at = now()
    where key = p_key;
  end if;
  return public.auth_attempt_json(v, p_max, false);
end;
$$;

-- The reserved attempt never reached the check (provider error, rate limit): give it back.
-- A lock is never lifted this way.
create or replace function public.refund_auth_attempt(p_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.auth_attempts
  set attempt_count = greatest(attempt_count - 1, 0), updated_at = now()
  where key = p_key and locked_until is null;
$$;

create or replace function public.clear_auth_attempts(p_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.auth_attempts where key = p_key;
$$;

-- Finds the auth user for an email (sign-in audit: only attempts on real accounts are
-- written to audit_logs). Reads auth.users, so it is service role only.
create or replace function public.user_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;

revoke all on function public.auth_attempt_json(public.auth_attempts, integer, boolean) from public, anon, authenticated;
revoke all on function public.begin_auth_attempt(text, integer, integer) from public, anon, authenticated;
revoke all on function public.record_auth_failure(text, integer, integer) from public, anon, authenticated;
revoke all on function public.refund_auth_attempt(text) from public, anon, authenticated;
revoke all on function public.clear_auth_attempts(text) from public, anon, authenticated;
revoke all on function public.user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.begin_auth_attempt(text, integer, integer) to service_role;
grant execute on function public.record_auth_failure(text, integer, integer) to service_role;
grant execute on function public.refund_auth_attempt(text) to service_role;
grant execute on function public.clear_auth_attempts(text) to service_role;
grant execute on function public.user_id_by_email(text) to service_role;
