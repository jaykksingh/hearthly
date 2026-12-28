-- Signing a person out everywhere (ADM-AUTH-04: resetting two-step signs the user out).
--
-- revoke_user_sessions() deletes the user's Supabase Auth sessions (their refresh tokens
-- go with them, so no session can be renewed) and stamps profiles.sessions_valid_after.
-- The API refuses any access token from a session that started before that moment, so
-- even tokens that are still within their one-hour lifetime stop working at once.

alter table public.profiles add column sessions_valid_after timestamptz;

comment on column public.profiles.sessions_valid_after is
  'Sessions started before this time are refused by the API. Set by revoke_user_sessions().';

create or replace function public.revoke_user_sessions(p_user_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  t timestamptz := now();
begin
  update public.profiles set sessions_valid_after = t where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
  return t;
end;
$$;

revoke all on function public.revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid) to service_role;
