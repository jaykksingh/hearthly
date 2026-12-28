-- Staff invites (ADM-STF-02). Contract: API_CONTRACT_M1.md ("Staff and roles", "Database").
--
-- A super admin invites a work email with a staff role. The person gets a link with a
-- one-time token (only its SHA-256 is stored here), sets their name and password through
-- the API, and then signs in like any staff member (password, then an authenticator).
-- Invites expire after 7 days. At most one open invite per email: inviting again after
-- expiry replaces the expired one. Accounts are never created here; the API creates the
-- auth user and then calls complete_staff_invite().
-- Service role only, like every table in public (20261114000100).

create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  staff_role text not null
    check (staff_role in ('super_admin', 'ops', 'verification', 'finance', 'support')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_user_id uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  -- Null with revoked_at set: replaced by a newer invite after it expired.
  revoked_by uuid references public.profiles (id) on delete set null,
  constraint staff_invites_one_outcome check (accepted_at is null or revoked_at is null)
);

comment on table public.staff_invites is
  'Staff invites (ADM-STF-02). Only the token hash is stored. Written through hearthly-api only.';

create unique index staff_invites_one_open_per_email_idx
  on public.staff_invites (email)
  where accepted_at is null and revoked_at is null;
create index staff_invites_created_at_idx on public.staff_invites (created_at desc);

alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;

create policy "staff_invites: admin can read"
  on public.staff_invites for select
  to authenticated
  using ((select public.is_admin()));

-- The invite as the API returns it (with the inviter's name).
create or replace function public.staff_invite_json(v public.staff_invites)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', v.id,
    'email', v.email,
    'staff_role', v.staff_role,
    'invited_by', v.invited_by,
    'invited_by_name', (
      select coalesce(p.full_name, p.email) from public.profiles p where p.id = v.invited_by
    ),
    'created_at', v.created_at,
    'expires_at', v.expires_at
  );
$$;

-- Creates an invite. Outcomes:
--   created        { invite, replaced_id }  (replaced_id: an expired invite it replaced)
--   pending        { invite }               (an unexpired invite is open for this email)
--   already_staff                           (the email belongs to a staff member)
--   email_in_use                            (the email belongs to another account)
create or replace function public.create_staff_invite(
  p_email text,
  p_staff_role text,
  p_token_hash text,
  p_invited_by uuid,
  p_ttl_hours integer default 168
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.staff_invites;
  uid uuid;
  replaced uuid;
begin
  -- One invite decision per email at a time (the partial unique index also guards it).
  perform pg_advisory_xact_lock(hashtextextended('staff_invite:' || p_email, 0));

  select id into uid from auth.users where lower(email) = p_email limit 1;
  if uid is not null then
    if exists (select 1 from public.staff_members s where s.user_id = uid) then
      return jsonb_build_object('outcome', 'already_staff');
    end if;
    return jsonb_build_object('outcome', 'email_in_use');
  end if;

  select * into v
  from public.staff_invites
  where email = p_email and accepted_at is null and revoked_at is null
  for update;
  if found then
    if v.expires_at > now() then
      return jsonb_build_object('outcome', 'pending', 'invite', public.staff_invite_json(v));
    end if;
    update public.staff_invites set revoked_at = now() where id = v.id;
    replaced := v.id;
  end if;

  insert into public.staff_invites (email, staff_role, token_hash, invited_by, expires_at)
  values (p_email, p_staff_role, p_token_hash, p_invited_by,
          now() + make_interval(hours => p_ttl_hours))
  returning * into v;

  return jsonb_build_object(
    'outcome', 'created',
    'invite', public.staff_invite_json(v),
    'replaced_id', replaced
  );
end;
$$;

-- Open invites (not accepted, not revoked), expired ones included and flagged.
create or replace function public.staff_invite_list()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.staff_invite_json(v) || jsonb_build_object('expired', v.expires_at <= now())
  from public.staff_invites v
  where v.accepted_at is null and v.revoked_at is null
  order by v.created_at desc, v.id;
$$;

-- Revokes an open invite. Returns it, or null when it was not open.
create or replace function public.revoke_staff_invite(p_id uuid, p_by uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.staff_invites;
begin
  update public.staff_invites
  set revoked_at = now(), revoked_by = p_by
  where id = p_id and accepted_at is null and revoked_at is null
  returning * into v;
  if not found then
    return null;
  end if;
  return public.staff_invite_json(v);
end;
$$;

-- The invite behind a token hash, with its status (pending, expired, accepted, revoked).
create or replace function public.staff_invite_by_token(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.staff_invite_json(v) || jsonb_build_object(
    'status',
    case
      when v.accepted_at is not null then 'accepted'
      when v.revoked_at is not null then 'revoked'
      when v.expires_at <= now() then 'expired'
      else 'pending'
    end
  )
  from public.staff_invites v
  where v.token_hash = p_token_hash;
$$;

-- Turns a freshly created account into staff, in one transaction: the invite is marked
-- accepted, the profile becomes admin with the given name and the invited email, the staff
-- row gets the invited role, and the audit entry (p_audit: actor_id, action, target_type,
-- target_id, metadata, ip) is written. False (nothing changed, nothing written) when the
-- invite is no longer open.
create or replace function public.complete_staff_invite(
  p_invite_id uuid,
  p_user_id uuid,
  p_full_name text,
  p_audit jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.staff_invites;
begin
  update public.staff_invites
  set accepted_at = now(), accepted_user_id = p_user_id
  where id = p_invite_id
    and accepted_at is null
    and revoked_at is null
    and expires_at > now()
  returning * into v;
  if not found then
    return false;
  end if;

  update public.profiles
  set role = 'admin', full_name = p_full_name, email = v.email
  where id = p_user_id;
  if not found then
    raise exception 'complete_staff_invite: no profile for %', p_user_id;
  end if;

  insert into public.staff_members (user_id, staff_role) values (p_user_id, v.staff_role);

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata, ip)
  values (
    (p_audit ->> 'actor_id')::uuid,
    p_audit ->> 'action',
    p_audit ->> 'target_type',
    p_audit ->> 'target_id',
    coalesce(p_audit -> 'metadata', '{}'::jsonb),
    (p_audit ->> 'ip')::inet
  );
  return true;
end;
$$;

revoke all on function public.staff_invite_json(public.staff_invites) from public, anon, authenticated;
revoke all on function public.create_staff_invite(text, text, text, uuid, integer) from public, anon, authenticated;
revoke all on function public.staff_invite_list() from public, anon, authenticated;
revoke all on function public.revoke_staff_invite(uuid, uuid) from public, anon, authenticated;
revoke all on function public.staff_invite_by_token(text) from public, anon, authenticated;
revoke all on function public.complete_staff_invite(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_staff_invite(text, text, text, uuid, integer) to service_role;
grant execute on function public.staff_invite_list() to service_role;
grant execute on function public.revoke_staff_invite(uuid, uuid) to service_role;
grant execute on function public.staff_invite_by_token(text) to service_role;
grant execute on function public.complete_staff_invite(uuid, uuid, text, jsonb) to service_role;
