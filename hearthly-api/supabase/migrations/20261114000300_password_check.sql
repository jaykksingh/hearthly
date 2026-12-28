-- Checks a password against the account's hash in the database, so a wrong password is
-- answered without calling Supabase Auth at all. Why:
-- - Supabase Auth counts sign-ins per IP, and every call from hearthly-api has the API's
--   IP. If wrong passwords reached it, anyone could use up that one shared allowance and
--   block sign-in for all staff. With this check only correct passwords reach Supabase Auth,
--   so its default limits stay in place.
-- - hearthly-api sends up to four candidate strings (the peppered password, and during the
--   move to peppered passwords the plain one) and learns which one, if any, matches.
--
-- Returns { user_id, match }: match is the 1-based index of the matching candidate, 0 for
-- none, -1 when the hash is not bcrypt (Supabase Auth then decides). An unknown email does
-- the same amount of work against a dummy hash, so timing does not reveal whether an account
-- exists. Reads auth.users, so it is service role only.

create or replace function public.check_password(p_email text, p_candidates text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  -- bcrypt (cost 10, like Supabase Auth) of a random string nobody knows.
  dummy constant text := '$2a$10$PJLJLpVP9JXmXzQjB0PjxeqJFd2dLPl/cx3ypDqSu7w7ZCIBV6Xs2';
  uid uuid;
  hash text;
  i integer;
begin
  if p_candidates is null or cardinality(p_candidates) not between 1 and 4 then
    raise exception 'check_password takes 1 to 4 candidates' using errcode = '22023';
  end if;

  -- Supabase Auth stores emails in lower case.
  select u.id, u.encrypted_password into uid, hash
  from auth.users u
  where u.email = lower(p_email)
  limit 1;

  if uid is null then
    perform extensions.crypt(c, dummy) from unnest(p_candidates) as c;
    return jsonb_build_object('user_id', null, 'match', null);
  end if;

  if hash is null or hash !~ '^\$2a\$[0-9]{2}\$' then
    return jsonb_build_object('user_id', uid, 'match', -1);
  end if;

  for i in 1 .. cardinality(p_candidates) loop
    if extensions.crypt(p_candidates[i], hash) = hash then
      return jsonb_build_object('user_id', uid, 'match', i);
    end if;
  end loop;
  return jsonb_build_object('user_id', uid, 'match', 0);
end;
$fn$;

revoke all on function public.check_password(text, text[]) from public, anon, authenticated;
grant execute on function public.check_password(text, text[]) to service_role;
