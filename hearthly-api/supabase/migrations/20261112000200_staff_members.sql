-- M1 admin auth: staff sub-roles for profiles.role = 'admin'.
-- Contract: API_CONTRACT_M1.md ("Conventions", "Staff role access matrix", "Database").

create table public.staff_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  staff_role text not null check (staff_role in ('super_admin', 'ops', 'verification', 'finance', 'support')),
  created_at timestamptz not null default now()
);

comment on table public.staff_members is
  'Admin staff sub-role. Written by the service role only; admins can read.';

-- True when the caller is an admin with a staff role. SECURITY DEFINER so RLS policies
-- can use it without recursing through the profiles/staff_members policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.staff_members s on s.user_id = p.id
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

alter table public.staff_members enable row level security;

revoke all on public.staff_members from anon, authenticated;
grant select on public.staff_members to authenticated;

create policy "staff_members: admin can read"
  on public.staff_members for select
  to authenticated
  using ((select public.is_admin()));

-- Admins can read every profile (staff directory, verification queue).
create policy "profiles: admin can read"
  on public.profiles for select
  to authenticated
  using ((select public.is_admin()));
