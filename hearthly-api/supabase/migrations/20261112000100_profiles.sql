-- M0/M1 foundation: profiles (one row per auth.users row).
-- Contract: hearthly-docs/docs/API_CONTRACT_M1.md ("Profile", "Database").

-- Shared trigger helper: keep updated_at current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'partner', 'admin')),
  -- Always E.164 (+91...). Supabase Auth stores auth.users.phone without the '+'.
  phone text unique check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  full_name text check (full_name is null or char_length(full_name) between 1 and 120),
  avatar_url text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per auth user. role is set by the signup trigger (never admin) or by the service role.';

create index profiles_role_idx on public.profiles (role);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Signup trigger: create the profile for every new auth user.
-- The role comes from the sign-up metadata but only customer or partner are accepted;
-- admin is granted by the service role (seed or staff tooling), never by a client.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
  requested_lang text := new.raw_user_meta_data ->> 'preferred_language';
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
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS: a user reads and updates only their own row. Role is not client-writable:
-- UPDATE is granted on the editable columns only (API-AUTH-03 "Roles cannot be changed by the client").
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, email, avatar_url, preferred_language) on public.profiles to authenticated;

create policy "profiles: owner can read"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: owner can update editable fields"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
