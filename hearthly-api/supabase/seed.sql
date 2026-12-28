-- Local development seed (applied by `npx supabase start` / `npx supabase db reset`).
-- Never run against staging or production.
--
-- One super admin, as documented in API_CONTRACT_M1.md ("Local development"):
--   admin@hearthly.local / Hearthly#Admin1
-- TOTP is not enrolled; the admin app enrols it on first sign-in.
-- The password is stored plain (like one set in the Supabase dashboard); hearthly-api re-stores
-- it peppered on the first sign-in (PASSWORD_LEGACY_FALLBACK), so the seed does not depend on
-- the local PASSWORD_PEPPER.

do $$
declare
  admin_id constant uuid := '00000000-0000-4000-8000-00000000a001';
  admin_email constant text := 'admin@hearthly.local';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    -- GoTrue expects empty strings, not NULL, in these token columns.
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  )
  values (
    '00000000-0000-0000-0000-000000000000', admin_id, 'authenticated', 'authenticated',
    admin_email, extensions.crypt('Hearthly#Admin1', extensions.gen_salt('bf', 10)), now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    '{"full_name": "Hearthly Admin"}'::jsonb,
    now(), now(),
    '', '', '', '', '', '', '', ''
  )
  on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  )
  values (
    admin_id, admin_id, admin_id::text, 'email',
    jsonb_build_object('sub', admin_id::text, 'email', admin_email, 'email_verified', true),
    now(), now(), now()
  )
  on conflict do nothing;

  -- The signup trigger created the profile as a customer; promote it.
  update public.profiles
  set role = 'admin', full_name = 'Hearthly Admin', email = admin_email
  where id = admin_id;

  insert into public.staff_members (user_id, staff_role)
  values (admin_id, 'super_admin')
  on conflict (user_id) do update set staff_role = excluded.staff_role;
end;
$$;
