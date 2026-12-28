-- Customer onboarding (API-AUTH-04, CUS-AUTH-04/05). Contract: API_CONTRACT_M1.md
-- ("Customer onboarding", "Database").
--
-- - addresses: the customer's saved addresses. Onboarding writes the first (default) one.
-- - profiles.referral_code: the code a customer typed at sign-up ("Have a referral code?").
--   Stored as entered; nothing validates or rewards it yet.
-- - save_customer_onboarding(): name, email and the default address in one transaction,
--   so a half-finished onboarding is never saved. Calling it again updates both.
-- Clients have no database access (20261114000100); the RLS policies are a second layer.

alter table public.profiles
  add column referral_code text
  check (referral_code is null or referral_code ~ '^[A-Z0-9-]{1,32}$');

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('flat', 'house')),
  label text not null default 'Home' check (char_length(label) between 1 and 40),
  society_name text check (society_name is null or char_length(society_name) between 1 and 120),
  tower text check (tower is null or char_length(tower) between 1 and 40),
  flat_no text check (flat_no is null or char_length(flat_no) between 1 and 20),
  house_no text check (house_no is null or char_length(house_no) between 1 and 40),
  street text check (street is null or char_length(street) between 1 and 200),
  area text not null check (char_length(area) between 1 and 120),
  city text not null check (char_length(city) between 1 and 80),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  landmark text check (landmark is null or char_length(landmark) between 1 and 200),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  gate_approval text not null
    check (gate_approval in ('gate_app', 'call_me', 'guard_desk', 'no_gate')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint addresses_flat_needs_society_and_flat
    check (kind <> 'flat' or (society_name is not null and flat_no is not null)),
  constraint addresses_house_needs_number check (kind <> 'house' or house_no is not null)
);

comment on table public.addresses is
  'Customer addresses (API_CONTRACT_M1 AddressInput). Written through hearthly-api only.';

create index addresses_user_idx on public.addresses (user_id, created_at);
-- At most one default address per customer.
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;

create trigger addresses_set_updated_at
  before update on public.addresses
  for each row execute function public.set_updated_at();

alter table public.addresses enable row level security;
revoke all on public.addresses from anon, authenticated;

create policy "addresses: owner can read and write"
  on public.addresses for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "addresses: admin can read"
  on public.addresses for select
  to authenticated
  using ((select public.is_admin()));

-- One call for the whole onboarding step. p_address holds AddressInput, already validated
-- by the API (the table constraints check it again). Returns { profile, address }, or null
-- when the user is not a customer.
create or replace function public.save_customer_onboarding(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_referral_code text,
  p_address jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  addr public.addresses;
  existing uuid;
begin
  update public.profiles
  set full_name = p_full_name,
      email = p_email,
      referral_code = coalesce(p_referral_code, referral_code)
  where id = p_user_id and role = 'customer'
  returning * into prof;
  if not found then
    return null;
  end if;

  select id into existing
  from public.addresses
  where user_id = p_user_id and is_default
  for update;

  if existing is null then
    insert into public.addresses (
      user_id, kind, label, society_name, tower, flat_no, house_no, street, area, city,
      pincode, landmark, lat, lng, gate_approval, is_default
    )
    values (
      p_user_id,
      p_address ->> 'kind',
      coalesce(p_address ->> 'label', 'Home'),
      p_address ->> 'society_name',
      p_address ->> 'tower',
      p_address ->> 'flat_no',
      p_address ->> 'house_no',
      p_address ->> 'street',
      p_address ->> 'area',
      p_address ->> 'city',
      p_address ->> 'pincode',
      p_address ->> 'landmark',
      (p_address ->> 'lat')::double precision,
      (p_address ->> 'lng')::double precision,
      p_address ->> 'gate_approval',
      true
    )
    returning * into addr;
  else
    update public.addresses
    set kind = p_address ->> 'kind',
        label = coalesce(p_address ->> 'label', 'Home'),
        society_name = p_address ->> 'society_name',
        tower = p_address ->> 'tower',
        flat_no = p_address ->> 'flat_no',
        house_no = p_address ->> 'house_no',
        street = p_address ->> 'street',
        area = p_address ->> 'area',
        city = p_address ->> 'city',
        pincode = p_address ->> 'pincode',
        landmark = p_address ->> 'landmark',
        lat = (p_address ->> 'lat')::double precision,
        lng = (p_address ->> 'lng')::double precision,
        gate_approval = p_address ->> 'gate_approval'
    where id = existing
    returning * into addr;
  end if;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', prof.id,
      'phone', prof.phone,
      'email', prof.email,
      'full_name', prof.full_name,
      'avatar_url', prof.avatar_url,
      'role', prof.role,
      'preferred_language', prof.preferred_language,
      'created_at', prof.created_at,
      'updated_at', prof.updated_at
    ),
    'address', to_jsonb(addr)
  );
end;
$$;

revoke all on function public.save_customer_onboarding(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_customer_onboarding(uuid, text, text, text, jsonb) to service_role;
