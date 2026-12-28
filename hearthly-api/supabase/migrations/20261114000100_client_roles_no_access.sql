-- Clients never use the database directly. The admin console and the mobile app call
-- hearthly-api, which uses the service role; nobody else needs the Data API.
--
-- The anon key is public (it has shipped in app builds), and a signed-in user's own access
-- token plus that key would reach the Data API (PostgREST, GraphQL) as `authenticated`. So
-- both roles lose every privilege in `public`: no table, no view, no function, including
-- the grants earlier migrations gave `authenticated` for owner and admin reads. Row Level
-- Security and its policies stay on as a second layer.
--
-- Supabase's default privileges give anon and authenticated every new table and function in
-- `public`; those defaults are removed too, so objects added by later migrations start
-- closed. (Functions also lose the built-in EXECUTE for PUBLIC. Triggers do not need it.)

do $$
declare
  r record;
begin
  for r in
    select c.oid::regclass as rel
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
  loop
    execute format('revoke all on %s from anon, authenticated', r.rel);
  end loop;

  for r in
    select c.oid::regclass as seq
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
  loop
    execute format('revoke all on sequence %s from anon, authenticated', r.seq);
  end loop;

  for r in
    select p.oid::regprocedure as fn
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f', 'p')
  loop
    execute format('revoke all on routine %s from public, anon, authenticated', r.fn);
  end loop;
end;
$$;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
