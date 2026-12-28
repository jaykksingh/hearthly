-- Reconciles databases that applied an earlier, since-withdrawn version of
-- 20261112000500 (it created `auth_attempts` with a `failed_count` column instead of
-- `admin_login_attempts`). On those databases 20261113000100 failed with
-- "relation auth_attempts already exists".
--
-- Versioned to run before 20261113000100 there. Everywhere else it does nothing:
-- - fresh databases: the old table never existed;
-- - databases already on 20261113000100+: `auth_attempts` has `attempt_count`, which is
--   left alone (apply with `supabase db push --include-all`, since the version is older
--   than their latest).
-- The old table only held short-lived lockout counters, so nothing of value is dropped.

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public' and table_name = 'auth_attempts' and column_name = 'failed_count'
  ) then
    drop function if exists public.auth_attempt_state(text, integer);
    drop function if exists public.record_auth_failure(text, integer, integer);
    drop function if exists public.clear_auth_attempts(text);
    drop table public.auth_attempts;
  end if;
end;
$$;
