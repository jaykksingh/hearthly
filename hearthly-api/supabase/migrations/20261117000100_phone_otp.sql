-- Mobile phone sign-in (API-AUTH-01/02, CUS-AUTH-02/03). Contract: API_CONTRACT_M1.md
-- ("Mobile auth: phone OTP", "Database").
--
-- Supabase Auth sends and checks the codes; this table holds the abuse rules the API
-- applies first, with the database as the only clock:
-- - a code can be sent again 30 seconds after the last one, and at most 5 times an hour per
--   number (stops SMS bombing of one number);
-- - five wrong codes lock the number for 15 minutes. That counter is auth_attempts (key
--   `otp:<sha256 of the digits>`), the same reserve-before-check counter as admin passwords,
--   so parallel guesses cannot get past five;
-- - verified_at marks the first successful sign-in (is_new_user).
-- Service role only, like every table in public (20261114000100).

create table public.otp_attempts (
  -- Digits only, no '+' (as Supabase Auth stores auth.users.phone).
  phone text primary key check (phone ~ '^[1-9][0-9]{7,14}$'),
  last_sent_at timestamptz,
  -- Codes sent in the window that started at window_started_at.
  send_count integer not null default 0 check (send_count >= 0),
  window_started_at timestamptz,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

create index otp_attempts_updated_at_idx on public.otp_attempts (updated_at);

alter table public.otp_attempts enable row level security;
revoke all on public.otp_attempts from anon, authenticated;

-- Reserves one send. Returns one of:
--   { allowed: true, sent_at, previous_sent_at }          (refund with refund_otp_send)
--   { allowed: false, reason: 'locked', locked_until }    (five wrong codes)
--   { allowed: false, reason: 'too_soon', retry_after_s } (30 s spacing or hourly cap)
create or replace function public.begin_otp_send(
  p_phone text,
  p_lock_key text,
  p_resend_seconds integer default 30,
  p_max_per_window integer default 5,
  p_window_seconds integer default 3600
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.otp_attempts;
  locked timestamptz;
  next_at timestamptz;
  win interval := make_interval(secs => p_window_seconds);
begin
  -- Housekeeping: numbers that never signed in and were idle for a day. Rows with
  -- verified_at stay (they answer is_new_user). Skips rows other requests hold.
  delete from public.otp_attempts
  where phone in (
    select phone from public.otp_attempts
    where verified_at is null and updated_at < now() - interval '1 day'
    limit 100
    for update skip locked
  );

  select a.locked_until into locked
  from public.auth_attempts a
  where a.key = p_lock_key and a.locked_until > now();
  if locked is not null then
    return jsonb_build_object('allowed', false, 'reason', 'locked', 'locked_until', locked);
  end if;

  insert into public.otp_attempts (phone) values (p_phone) on conflict (phone) do nothing;
  select * into v from public.otp_attempts where phone = p_phone for update;

  if v.window_started_at is null or v.window_started_at + win <= now() then
    v.window_started_at := now();
    v.send_count := 0;
  end if;

  next_at := v.last_sent_at + make_interval(secs => p_resend_seconds);
  if v.send_count >= p_max_per_window then
    next_at := greatest(coalesce(next_at, now()), v.window_started_at + win);
  end if;
  if next_at is not null and next_at > now() then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'too_soon',
      'retry_after_s', greatest(ceil(extract(epoch from (next_at - now())))::integer, 1)
    );
  end if;

  update public.otp_attempts
  set last_sent_at = now(),
      send_count = v.send_count + 1,
      window_started_at = v.window_started_at,
      updated_at = now()
  where phone = p_phone;

  return jsonb_build_object(
    'allowed', true,
    'sent_at', now(),
    'previous_sent_at', v.last_sent_at
  );
end;
$$;

-- The reserved send never happened (Supabase Auth or the SMS provider failed): give it back,
-- so the person can try again at once. Only if no newer send has happened since.
create or replace function public.refund_otp_send(
  p_phone text,
  p_sent_at timestamptz,
  p_previous_sent_at timestamptz
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.otp_attempts
  set last_sent_at = p_previous_sent_at,
      send_count = greatest(send_count - 1, 0),
      updated_at = now()
  where phone = p_phone and last_sent_at = p_sent_at;
$$;

-- Was a code sent in the last p_valid_seconds? (No: the verify answers OTP_EXPIRED.)
create or replace function public.otp_code_fresh(p_phone text, p_valid_seconds integer default 600)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.otp_attempts
    where phone = p_phone
      and last_sent_at > now() - make_interval(secs => p_valid_seconds)
  );
$$;

-- Records a successful verify. True when it is the first one for this number.
create or replace function public.mark_otp_verified(p_phone text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  prev timestamptz;
begin
  insert into public.otp_attempts (phone) values (p_phone) on conflict (phone) do nothing;
  select verified_at into prev from public.otp_attempts where phone = p_phone for update;
  update public.otp_attempts
  set verified_at = coalesce(verified_at, now()), updated_at = now()
  where phone = p_phone;
  return prev is null;
end;
$$;

-- The account for a phone (digits, no '+'). Reads auth.users, so service role only.
create or replace function public.user_id_by_phone(p_phone text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where phone = p_phone limit 1;
$$;

revoke all on function public.begin_otp_send(text, text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.refund_otp_send(text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.otp_code_fresh(text, integer) from public, anon, authenticated;
revoke all on function public.mark_otp_verified(text) from public, anon, authenticated;
revoke all on function public.user_id_by_phone(text) from public, anon, authenticated;
grant execute on function public.begin_otp_send(text, text, integer, integer, integer) to service_role;
grant execute on function public.refund_otp_send(text, timestamptz, timestamptz) to service_role;
grant execute on function public.otp_code_fresh(text, integer) to service_role;
grant execute on function public.mark_otp_verified(text) to service_role;
grant execute on function public.user_id_by_phone(text) to service_role;
