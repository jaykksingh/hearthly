-- Fixes two problems in 20261113000600_session_reason_and_limits:
--
-- 1. Per-IP limits were checked with the read-only rate_limit_state() and counted only after
--    a failure. Parallel requests all passed the check before any of them was counted, so a
--    burst from one IP could get far more attempts through than the limit. Now every attempt
--    takes a slot with hit_rate_limit() BEFORE the password or code is checked (atomic, under
--    a row lock), exactly like the account lockout, and refund_rate_limit() gives the slot
--    back when the attempt did not fail (right password, Supabase Auth down). A burst can
--    never pass the limit.
-- 2. It added revoke_user_sessions(uuid, text) next to the older revoke_user_sessions(uuid),
--    which does not record why. The old overload is dropped; nothing calls it.

drop function if exists public.rate_limit_state(text, integer, integer);
drop function if exists public.revoke_user_sessions(uuid);

-- Counts one hit. Returns { allowed, remaining, retry_after_s, reset_s, window_start }:
-- reset_s is when the window ends (for RateLimit headers), window_start identifies the window
-- for refund_rate_limit().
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
  reset_s integer;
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
  reset_s := greatest(ceil(extract(epoch from (v.window_start + win - now())))::integer, 1);

  if v.hits >= p_limit then
    return jsonb_build_object('allowed', false, 'remaining', 0, 'retry_after_s', reset_s,
                              'reset_s', reset_s, 'window_start', v.window_start);
  end if;

  v.hits := v.hits + 1;
  update public.rate_limits set window_start = v.window_start, hits = v.hits where key = p_key;
  return jsonb_build_object('allowed', true, 'remaining', p_limit - v.hits, 'retry_after_s', 0,
                            'reset_s', reset_s, 'window_start', v.window_start);
end;
$$;

-- Gives back a slot taken by hit_rate_limit(), if its window is still the current one.
create or replace function public.refund_rate_limit(p_key text, p_window_start timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.rate_limits
  set hits = greatest(hits - 1, 0)
  where key = p_key and window_start = p_window_start;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.refund_rate_limit(text, timestamptz) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.refund_rate_limit(text, timestamptz) to service_role;
