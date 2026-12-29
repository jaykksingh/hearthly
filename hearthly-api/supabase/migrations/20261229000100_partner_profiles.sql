-- Partner onboarding, KYC and the verification queue (API-AUTH-05/06/07, PAR-ONB, PAR-KYC,
-- ADM-VER). Contract: API_CONTRACT_M1.md ("Partner onboarding and KYC", "Verification queue").
--
-- - partner_profiles: one row per partner, created as `draft` by the signup trigger.
--   Only the last 4 Aadhaar digits and a provider reference are stored, never the number.
-- - kyc-selfies: private Storage bucket. Only the API (service role) reads or writes it.
-- - verification_queue() / verification_subject(): what staff see.
-- - review_partner(): every staff action, in one transaction with its audit entry, so there is
--   no decision without a record and no record of a decision that did not happen.
-- Clients have no database access (20261114000100); the RLS policies are a second layer.

create table public.partner_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  trade text check (trade in (
    'house_help', 'cook', 'electrician', 'plumber', 'carpenter', 'painter', 'mason', 'helper',
    'party_helper'
  )),
  experience_years integer check (experience_years between 0 and 50),
  work_area text check (char_length(work_area) between 1 and 120),
  referral_code text check (referral_code ~ '^[A-Z0-9-]{1,32}$'),
  kyc_name text check (char_length(kyc_name) between 1 and 120),
  aadhaar_last4 text check (aadhaar_last4 ~ '^[0-9]{4}$'),
  aadhaar_reference text,
  aadhaar_status text not null default 'not_started'
    check (aadhaar_status in ('not_started', 'pending', 'passed', 'failed')),
  -- The DigiLocker request in progress: single use, so a result cannot be replayed or
  -- attached to another person's account.
  aadhaar_state text,
  aadhaar_state_expires_at timestamptz,
  selfie_path text,
  selfie_status text not null default 'not_started'
    check (selfie_status in ('not_started', 'pending', 'passed', 'failed')),
  police_consent_at timestamptz,
  police_status text not null default 'not_started'
    check (police_status in ('not_started', 'pending', 'passed', 'failed')),
  skill_test_status text not null default 'not_started'
    check (skill_test_status in ('not_started', 'pending', 'passed', 'failed')),
  upi_id text,
  upi_name text,
  upi_status text not null default 'not_started'
    check (upi_status in ('not_started', 'pending', 'passed', 'failed')),
  status text not null default 'draft'
    check (status in ('draft', 'under_review', 'approved', 'not_approved')),
  review_reason text check (char_length(review_reason) between 1 and 500),
  helper_only boolean not null default false,
  online boolean not null default false,
  submitted_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The API checks this first and says what is missing; the database makes it certain.
  constraint partner_profiles_submitted_is_complete check (
    status not in ('under_review', 'approved')
    or (trade is not null and experience_years is not null and work_area is not null
        and aadhaar_status = 'passed' and selfie_status = 'passed'
        and police_consent_at is not null and upi_id is not null and submitted_at is not null)
  ),
  constraint partner_profiles_approved_needs_police
    check (status <> 'approved' or police_status = 'passed'),
  constraint partner_profiles_online_needs_approval check (not online or status = 'approved')
);

comment on table public.partner_profiles is
  'Partner onboarding, KYC and review state. Written through hearthly-api only.';

create index partner_profiles_queue_idx
  on public.partner_profiles (submitted_at)
  where status = 'under_review';

create trigger partner_profiles_set_updated_at
  before update on public.partner_profiles
  for each row execute function public.set_updated_at();

alter table public.partner_profiles enable row level security;
revoke all on public.partner_profiles from anon, authenticated;

create policy "partner_profiles: owner can read"
  on public.partner_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "partner_profiles: admin can read"
  on public.partner_profiles for select
  to authenticated
  using ((select public.is_admin()));

-- Signup trigger: as before (20261112000100), plus a draft partner profile for partners.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
  requested_lang text := new.raw_user_meta_data ->> 'preferred_language';
  referral text := upper(btrim(new.raw_user_meta_data ->> 'referral_code'));
begin
  insert into public.profiles (id, role, phone, email, full_name, preferred_language)
  values (
    new.id,
    case when requested_role in ('customer', 'partner') then requested_role else 'customer' end,
    case
      when new.phone is null or new.phone = '' then null
      when left(new.phone, 1) = '+' then new.phone
      else '+' || new.phone
    end,
    nullif(new.email, ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    case when requested_lang in ('en', 'hi') then requested_lang else 'en' end
  );
  if requested_role = 'partner' then
    insert into public.partner_profiles (user_id, referral_code)
    values (new.id, case when referral ~ '^[A-Z0-9-]{1,32}$' then referral end);
  end if;
  return new;
end;
$$;

-- Partner accounts created before this migration.
insert into public.partner_profiles (user_id)
select id from public.profiles where role = 'partner'
on conflict (user_id) do nothing;

-- Someone who asked for a code in the wrong part of the app (customer instead of partner, or
-- the other way round) and never signed in may still choose. False once the account was used.
create or replace function public.switch_unused_role(p_user_id uuid, p_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_role not in ('customer', 'partner') then
    raise exception 'switch_unused_role: role % is not allowed', p_role;
  end if;
  update public.profiles p
  set role = p_role
  where p.id = p_user_id
    and p.role in ('customer', 'partner')
    and p.full_name is null
    and exists (
      select 1 from auth.users u where u.id = p.id and u.last_sign_in_at is null
    )
    and not exists (
      select 1 from public.otp_attempts o
      where o.phone = ltrim(p.phone, '+') and o.verified_at is not null
    );
  if not found then
    return false;
  end if;
  if p_role = 'partner' then
    insert into public.partner_profiles (user_id) values (p_user_id)
    on conflict (user_id) do nothing;
  else
    delete from public.partner_profiles where user_id = p_user_id;
  end if;
  return true;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc-selfies', 'kyc-selfies', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Where an application stands (contract "QueueStatus"). `new`: submitted in the last 24 hours
-- and no check has a result yet.
create or replace function public.partner_queue_status(v public.partner_profiles)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when v.submitted_at > now() - interval '24 hours'
      and v.upi_status <> 'failed'
      and v.police_status in ('not_started', 'pending')
      and v.skill_test_status in ('not_started', 'pending') then 'new'
    when v.upi_status = 'failed' then 'name_mismatch'
    when v.police_status <> 'passed' then 'police_pending'
    when v.skill_test_status <> 'passed' then 'skill_test_due'
    else 'ready_to_approve'
  end;
$$;

-- One application as staff see it. The DigiLocker state never leaves the database.
create or replace function public.verification_subject_json(v public.partner_profiles)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'partner', to_jsonb(v) - 'aadhaar_state' - 'aadhaar_state_expires_at',
    'full_name', p.full_name,
    'phone', p.phone,
    'phone_verified', exists (
      select 1 from public.otp_attempts o
      where o.phone = ltrim(p.phone, '+') and o.verified_at is not null
    ),
    'queue_status', public.partner_queue_status(v)
  )
  from public.profiles p
  where p.id = v.user_id;
$$;

-- Null when the person is not a partner or never submitted an application.
create or replace function public.verification_subject(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.verification_subject_json(v)
  from public.partner_profiles v
  where v.user_id = p_user_id and v.submitted_at is not null;
$$;

-- Applications under review, oldest first. p_q matches part of the name, or of the phone when
-- it looks like a number. No LIKE, so % and _ are ordinary characters.
create or replace function public.verification_queue(
  p_status text,
  p_q text,
  p_limit integer,
  p_offset integer
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with matching as (
    select v
    from public.partner_profiles v
    join public.profiles p on p.id = v.user_id
    where v.status = 'under_review'
      and (p_status is null or public.partner_queue_status(v) = p_status)
      and (
        p_q is null
        or position(lower(p_q) in lower(coalesce(p.full_name, v.kyc_name, ''))) > 0
        or (p_q ~ '^[0-9 +-]*[0-9][0-9 +-]*$'
            and position(regexp_replace(p_q, '[^0-9]', '', 'g') in p.phone) > 0)
      )
  ), page as (
    select v from matching m
    order by (m.v).submitted_at, (m.v).user_id
    limit p_limit offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from matching),
    'items', coalesce(
      (select jsonb_agg(public.verification_subject_json(page.v)
                        order by (page.v).submitted_at, (page.v).user_id) from page),
      '[]'::jsonb
    )
  );
$$;

-- A staff action on an application, with its audit entry. p_action:
--   approve  police must have passed; helper_only until the skill test passes
--   reject   p_input.reason
--   checks   p_input.police, p_input.skill_test (each optional). After approval only the skill
--            test can change; passing it lifts helper_only
--   record   nothing changes (a document was requested, the police check was chased)
-- Returns 'ok', 'not_found', 'not_under_review' or 'police_not_passed'.
create or replace function public.review_partner(
  p_user_id uuid,
  p_action text,
  p_input jsonb,
  p_audit jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.partner_profiles;
  extra jsonb := '{}'::jsonb;
begin
  select * into v from public.partner_profiles where user_id = p_user_id for update;
  if not found or v.submitted_at is null then
    return 'not_found';
  end if;
  if v.status <> 'under_review'
     and not (p_action = 'checks' and v.status = 'approved' and not p_input ? 'police') then
    return 'not_under_review';
  end if;

  if p_action = 'approve' then
    if v.police_status <> 'passed' then
      return 'police_not_passed';
    end if;
    update public.partner_profiles
    set status = 'approved',
        approved_at = now(),
        review_reason = null,
        helper_only = skill_test_status <> 'passed'
    where user_id = p_user_id;
    extra := jsonb_build_object(
      'helper_only', v.skill_test_status <> 'passed', 'upi_status', v.upi_status
    );
  elsif p_action = 'reject' then
    update public.partner_profiles
    set status = 'not_approved', review_reason = p_input ->> 'reason'
    where user_id = p_user_id;
  elsif p_action = 'checks' then
    update public.partner_profiles
    set police_status = coalesce(p_input ->> 'police', police_status),
        skill_test_status = coalesce(p_input ->> 'skill_test', skill_test_status),
        helper_only = case
          when status = 'approved'
            then coalesce(p_input ->> 'skill_test', skill_test_status) <> 'passed'
          else helper_only
        end
    where user_id = p_user_id;
    extra := jsonb_build_object(
      'from', jsonb_build_object('police', v.police_status, 'skill_test', v.skill_test_status)
    );
  elsif p_action <> 'record' then
    raise exception 'review_partner: unknown action %', p_action;
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata, ip)
  values (
    (p_audit ->> 'actor_id')::uuid,
    p_audit ->> 'action',
    p_audit ->> 'target_type',
    p_audit ->> 'target_id',
    coalesce(p_audit -> 'metadata', '{}'::jsonb) || extra,
    (p_audit ->> 'ip')::inet
  );
  return 'ok';
end;
$$;

revoke all on function public.switch_unused_role(uuid, text) from public, anon, authenticated;
revoke all on function public.partner_queue_status(public.partner_profiles) from public, anon, authenticated;
revoke all on function public.verification_subject_json(public.partner_profiles) from public, anon, authenticated;
revoke all on function public.verification_subject(uuid) from public, anon, authenticated;
revoke all on function public.verification_queue(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.review_partner(uuid, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.switch_unused_role(uuid, text) to service_role;
grant execute on function public.partner_queue_status(public.partner_profiles) to service_role;
grant execute on function public.verification_subject_json(public.partner_profiles) to service_role;
grant execute on function public.verification_subject(uuid) to service_role;
grant execute on function public.verification_queue(text, text, integer, integer) to service_role;
grant execute on function public.review_partner(uuid, text, jsonb, jsonb) to service_role;
