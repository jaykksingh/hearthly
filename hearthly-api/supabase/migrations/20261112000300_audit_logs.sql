-- Append-only audit trail (API-AUTH-08, ADM-AUTH-05, ADM-VER-04).
-- Contract: API_CONTRACT_M1.md ("Database"): id, actor_id null, action, target_type,
-- target_id, metadata jsonb, ip, created_at. Insert by service role; admin read; never updated.

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  -- No foreign key on purpose: the entry must outlive the actor's account.
  actor_id uuid,
  action text not null check (char_length(action) between 1 and 100),
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip inet,
  created_at timestamptz not null default now()
);

create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_action_idx on public.audit_logs (action, created_at desc);
create index audit_logs_target_idx on public.audit_logs (target_type, target_id);

-- Append-only, enforced for every role including the service role (which bypasses RLS).
create or replace function public.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only (% is not allowed)', tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_logs_no_update
  before update or delete on public.audit_logs
  for each row execute function public.audit_logs_immutable();

create trigger audit_logs_no_truncate
  before truncate on public.audit_logs
  for each statement execute function public.audit_logs_immutable();

alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from anon, authenticated;
revoke update, delete, truncate on public.audit_logs from service_role;
grant select on public.audit_logs to authenticated;

create policy "audit_logs: admin can read"
  on public.audit_logs for select
  to authenticated
  using ((select public.is_admin()));
