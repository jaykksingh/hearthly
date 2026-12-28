-- 1. Why someone was signed out everywhere, so the admin console can say so
--    (e.g. "a super admin reset your two-step sign-in").
-- 2. Per-IP limits count failures only: a read-only check before the attempt, and a hit
--    after a failed one. A successful sign-in never uses up anyone's budget.
-- 3. Housekeeping deletes skip rows another transaction holds, so concurrent attempts
--    never wait on (or deadlock over) unrelated stale rows.

alter table public.profiles add column if not exists sessions_revoked_reason text;

comment on column public.profiles.sessions_revoked_reason is
  'Why sessions_valid_after was last set (e.g. mfa_reset). Shown to the person when signed out.';

create or replace function public.revoke_user_sessions(p_user_id uuid, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  t timestamptz := now();
begin
  update public.profiles
  set sessions_valid_after = t, sessions_revoked_reason = p_reason
  where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
  return t;
end;
$$;

revoke all on function public.revoke_user_sessions(uuid, text) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid, text) to service_role;

-- Read-only: would one more hit be over the limit? { allowed, retry_after_s, remaining }
create or replace function public.rate_limit_state(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select window_start, hits
    from public.rate_limits
    where key = p_key and window_start + make_interval(secs => p_window_seconds) > now()
  )
  select case
    when coalesce((select hits from r), 0) >= p_limit then jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after_s', greatest(ceil(extract(epoch from (
        (select window_start from r) + make_interval(secs => p_window_seconds) - now()
      )))::integer, 1))
    else jsonb_build_object(
      'allowed', true,
      'remaining', p_limit - coalesce((select hits from r), 0),
      'retry_after_s', 0)
  end;
$$;

revoke all on function public.rate_limit_state(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_state(text, integer, integer) to service_role;

-- Same behaviour as 20261113000100/000500, with non-blocking housekeeping.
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
  delete from public.auth_attempts
  where key in (
    select key from public.auth_attempts
    where updated_at < now() - interval '1 day'
      and (locked_until is null or locked_until < now())
    limit 100
    for update skip locked
  );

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

create or replace function public.hit_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.rate_limits;
  win interval := make_interval(secs => p_window_seconds);
begin
  delete from public.rate_limits
  where key in (
    select key from public.rate_limits
    where window_start < now() - interval '1 day'
    limit 100
    for update skip locked
  );

  insert into public.rate_limits (key, window_start, hits)
  values (p_key, now(), 0)
  on conflict (key) do nothing;

  select * into v from public.rate_limits where key = p_key for update;
  if v.window_start + win <= now() then
    v.window_start := now();
    v.hits := 0;
  end if;

  if v.hits >= p_limit then
    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after_s', greatest(ceil(extract(epoch from (v.window_start + win - now())))::integer, 1)
    );
  end if;

  v.hits := v.hits + 1;
  update public.rate_limits set window_start = v.window_start, hits = v.hits where key = p_key;
  return jsonb_build_object('allowed', true, 'remaining', p_limit - v.hits, 'retry_after_s', 0);
end;
$$;
