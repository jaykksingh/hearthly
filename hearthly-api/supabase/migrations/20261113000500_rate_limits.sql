-- Per-client-IP rate limits for admin sign-in and two-step codes.
--
-- Supabase Auth limits sign-ins per IP, but every admin sign-in reaches it from the API's
-- own IP, so its limit can neither tell staff apart nor stop one client on its own. The API
-- applies the same kind of limit per real client IP (forwarded by the admin console) before
-- calling Supabase, and passes Supabase's own 429 on as well. Fixed windows; the database
-- clock decides. Service role only.

create table public.rate_limits (
  key text primary key check (char_length(key) between 3 and 200),
  window_start timestamptz not null,
  hits integer not null check (hits >= 0)
);

create index rate_limits_window_idx on public.rate_limits (window_start);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- Counts one hit. Returns { allowed, retry_after_s, remaining }.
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
  delete from public.rate_limits where window_start < now() - interval '1 day';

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

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
