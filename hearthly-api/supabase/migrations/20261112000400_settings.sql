-- Key-value business rules edited from admin Settings (A20, ADM-SET).
-- DATA_MODEL.md 2.7: key text pk, value jsonb, updated_by, updated_at.
-- No rows are seeded: the mockup values are samples, not commitments.

create table public.settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,62}$'),
  value jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

alter table public.settings enable row level security;

-- Writes go through the API (service role) so they can be role-checked and audited.
revoke all on public.settings from anon, authenticated;
grant select on public.settings to authenticated;

create policy "settings: admin can read"
  on public.settings for select
  to authenticated
  using ((select public.is_admin()));
