-- A two-step code is claimed before Supabase checks it, so overlapping requests with the same
-- code never reach Supabase together. Before this, two parallel requests could both be
-- accepted (the "used" check ran before the code was remembered) and a third one answered
-- 503 MFA_UNAVAILABLE.
--
-- One row per (user, code) instead of one per user: a code being checked no longer replaces
-- the code accepted a moment ago. `accepted` is false while the code is being checked.

alter table public.mfa_used_codes drop constraint mfa_used_codes_pkey;
alter table public.mfa_used_codes add column accepted boolean not null default true;
alter table public.mfa_used_codes add primary key (user_id, code_hash);

-- 'claimed': this request checks the code; 'used': accepted in the last 90 seconds;
-- 'checking': another request is checking the same code right now.
create or replace function public.claim_mfa_code(
  p_user_id uuid,
  p_code_hash text,
  p_seconds integer default 90
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accepted boolean;
begin
  delete from public.mfa_used_codes where user_id = p_user_id and used_until <= now();

  insert into public.mfa_used_codes (user_id, code_hash, used_until, accepted)
  values (p_user_id, p_code_hash, now() + make_interval(secs => p_seconds), false)
  on conflict (user_id, code_hash) do nothing;
  if found then
    return 'claimed';
  end if;

  select accepted into v_accepted
  from public.mfa_used_codes
  where user_id = p_user_id and code_hash = p_code_hash;
  return case when v_accepted then 'used' else 'checking' end;
end;
$$;

-- Gives back a claim whose code was not accepted (wrong code, Supabase busy or down).
create or replace function public.release_mfa_code(p_user_id uuid, p_code_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.mfa_used_codes
  where user_id = p_user_id and code_hash = p_code_hash and not accepted;
$$;

create or replace function public.remember_mfa_code(
  p_user_id uuid,
  p_code_hash text,
  p_seconds integer default 90
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.mfa_used_codes (user_id, code_hash, used_until, accepted)
  values (p_user_id, p_code_hash, now() + make_interval(secs => p_seconds), true)
  on conflict (user_id, code_hash) do update
  set used_until = excluded.used_until, accepted = true;
$$;

create or replace function public.mfa_code_used(p_user_id uuid, p_code_hash text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mfa_used_codes
    where user_id = p_user_id and code_hash = p_code_hash and accepted and used_until > now()
  );
$$;

revoke all on function public.claim_mfa_code(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.release_mfa_code(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_mfa_code(uuid, text, integer) to service_role;
grant execute on function public.release_mfa_code(uuid, text) to service_role;
