-- Pending authenticator enrolment for the admin two-step step (ADM-AUTH-02).
--
-- Supabase returns a TOTP factor's QR code and secret only once, when the factor is created.
-- Keeping the pending enrolment here makes POST /admin/auth/mfa/enrol idempotent: a page
-- reload (or a double request) gets the same QR code instead of creating another
-- unverified factor. The row is deleted when the code is verified, when a super admin
-- resets two-step, or replaced once it expires. Service role only.

create table public.admin_mfa_enrolments (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('creating', 'ready')),
  -- Identifies the request that is creating the factor; only it may complete the row.
  claim_id uuid not null default gen_random_uuid(),
  factor_id uuid,
  qr_code text,
  secret text,
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (status = 'creating' or (factor_id is not null and qr_code is not null and secret is not null))
);

alter table public.admin_mfa_enrolments enable row level security;
revoke all on public.admin_mfa_enrolments from anon, authenticated;

-- Claims the right to create the user's pending factor, or returns the one that exists.
-- Returns JSON { outcome, enrolment, claim_id, stale_factor_id }:
--   ready   -> an unexpired enrolment exists; reuse it
--   claimed -> the caller must create the factor and call complete_mfa_enrolment
--              (stale_factor_id: a previous, expired factor to delete first)
--   busy    -> another request is creating it right now; read again shortly
create or replace function public.claim_mfa_enrolment(
  p_user_id uuid,
  p_ttl_minutes integer default 15,
  p_claim_timeout_seconds integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.admin_mfa_enrolments;
  stale uuid;
begin
  insert into public.admin_mfa_enrolments (user_id, status, expires_at)
  values (p_user_id, 'creating', now() + make_interval(mins => p_ttl_minutes))
  on conflict (user_id) do nothing
  returning * into v;

  if found then
    return jsonb_build_object('outcome', 'claimed', 'claim_id', v.claim_id,
                              'enrolment', null, 'stale_factor_id', null);
  end if;

  select * into v from public.admin_mfa_enrolments where user_id = p_user_id for update;

  if v.status = 'ready' and v.expires_at > now() then
    return jsonb_build_object('outcome', 'ready', 'claim_id', null, 'stale_factor_id', null,
      'enrolment', jsonb_build_object('factor_id', v.factor_id, 'qr_code', v.qr_code,
                                      'secret', v.secret, 'expires_at', v.expires_at));
  end if;

  if v.status = 'creating' and v.claimed_at > now() - make_interval(secs => p_claim_timeout_seconds) then
    return jsonb_build_object('outcome', 'busy', 'claim_id', null,
                              'enrolment', null, 'stale_factor_id', null);
  end if;

  -- Expired enrolment or an abandoned claim: take it over.
  stale := v.factor_id;
  update public.admin_mfa_enrolments
  set status = 'creating', claim_id = gen_random_uuid(), factor_id = null, qr_code = null,
      secret = null, claimed_at = now(), expires_at = now() + make_interval(mins => p_ttl_minutes)
  where user_id = p_user_id
  returning * into v;

  return jsonb_build_object('outcome', 'claimed', 'claim_id', v.claim_id,
                            'enrolment', null, 'stale_factor_id', stale);
end;
$$;

-- Stores the created factor. Returns the enrolment, or null if the claim was lost.
create or replace function public.complete_mfa_enrolment(
  p_user_id uuid,
  p_claim_id uuid,
  p_factor_id uuid,
  p_qr_code text,
  p_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.admin_mfa_enrolments;
begin
  update public.admin_mfa_enrolments
  set status = 'ready', factor_id = p_factor_id, qr_code = p_qr_code, secret = p_secret
  where user_id = p_user_id and claim_id = p_claim_id and status = 'creating'
  returning * into v;

  if not found then
    return null;
  end if;
  return jsonb_build_object('factor_id', v.factor_id, 'qr_code', v.qr_code,
                            'secret', v.secret, 'expires_at', v.expires_at);
end;
$$;

-- The unexpired, ready enrolment for a user (used by verify), or null.
create or replace function public.pending_mfa_enrolment(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('factor_id', factor_id, 'qr_code', qr_code,
                            'secret', secret, 'expires_at', expires_at)
  from public.admin_mfa_enrolments
  where user_id = p_user_id and status = 'ready' and expires_at > now();
$$;

revoke all on function public.claim_mfa_enrolment(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.complete_mfa_enrolment(uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.pending_mfa_enrolment(uuid) from public, anon, authenticated;
grant execute on function public.claim_mfa_enrolment(uuid, integer, integer) to service_role;
grant execute on function public.complete_mfa_enrolment(uuid, uuid, uuid, text, text) to service_role;
grant execute on function public.pending_mfa_enrolment(uuid) to service_role;
