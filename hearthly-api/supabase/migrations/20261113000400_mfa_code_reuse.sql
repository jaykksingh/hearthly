-- A two-step code is accepted once. An authenticator code stays the same for 30 seconds
-- (and Supabase accepts the neighbouring 30-second windows), so the last accepted code is
-- remembered for 90 seconds and a second use gets a clear "already used" answer instead
-- of reaching Supabase. Only a hash is stored. Service role only.

create table public.mfa_used_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code_hash text not null,
  used_until timestamptz not null
);

alter table public.mfa_used_codes enable row level security;
revoke all on public.mfa_used_codes from anon, authenticated;

create or replace function public.mfa_code_used(p_user_id uuid, p_code_hash text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mfa_used_codes
    where user_id = p_user_id and code_hash = p_code_hash and used_until > now()
  );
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
  insert into public.mfa_used_codes (user_id, code_hash, used_until)
  values (p_user_id, p_code_hash, now() + make_interval(secs => p_seconds))
  on conflict (user_id) do update
  set code_hash = excluded.code_hash, used_until = excluded.used_until;
$$;

revoke all on function public.mfa_code_used(uuid, text) from public, anon, authenticated;
revoke all on function public.remember_mfa_code(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.mfa_code_used(uuid, text) to service_role;
grant execute on function public.remember_mfa_code(uuid, text, integer) to service_role;
