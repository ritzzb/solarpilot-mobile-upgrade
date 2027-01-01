-- SolarPilot: vendors, design requests and their security rules.
--
-- NOTHING HERE HAS BEEN APPLIED. Read it, then run it once in
-- Supabase > SQL Editor. It only adds new tables, views and functions.
-- It does not touch auth, profiles or any table you already have.
--
-- How the security works, in plain words
--   1. Every table has Row Level Security (RLS) on. With RLS on and no policy,
--      nobody can read or write. Each policy below opens exactly one door.
--   2. The browser only holds the public anon key. A visitor, a bot or an AI
--      agent can call the database directly with that key, so the rules below
--      are the real protection. The checks in the web page are only for
--      friendly error messages.
--   3. Vendor role and status are never taken from user_metadata, because a
--      signed-in user can edit their own metadata. Status lives in a column
--      that browsers cannot write.
--   4. A new vendor is always "pending". Only you can set "verified", in
--      Table Editor (it runs with the service role, which bypasses RLS).
--   5. Phone numbers are never listed publicly. A vendor sees a customer's
--      name and phone only after the customer picks that vendor.
--   6. Limits stop floods: 5 requests per hour and 15 per day per customer,
--      one request per vendor per day, one vendor profile per account.
--
-- Also switch on in Supabase > Authentication:
--   - "Confirm email" (sign-ups must verify their email before they get a session)
--   - Keep the default sign-in rate limits. Leave CAPTCHA off for now: the website
--     does not send a CAPTCHA token yet, so switching it on would block sign-in.


-- Stop if the security migrations are already applied: running this file again would undo them.
do $$
begin
  if to_regprocedure('public.vendors_guard()') is not null
     or to_regprocedure('private.vendor_listings()') is not null
     or exists (select 1 from pg_catalog.pg_proc
                where oid = to_regprocedure('public.limit_design_requests()') and prosrc like '%pg_advisory%') then
    raise exception 'Security migrations are already applied. Do not run this older file again.';
  end if;
end;
$$;

-- ---------- helpers ----------

-- true when the signed-in user has confirmed their email address
create or replace function public.email_confirmed()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.email_confirmed() from public;
grant execute on function public.email_confirmed() to authenticated;

-- ---------- vendors ----------

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  business_name text not null check (char_length(business_name) between 2 and 80),
  contact_name text not null check (char_length(contact_name) between 2 and 60),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  city text not null check (char_length(city) between 2 and 60),
  state text not null check (char_length(state) between 2 and 40),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  categories text[] not null
    check (cardinality(categories) between 1 and 3
           and categories <@ array['Residential', 'Commercial', 'Agricultural']),
  services text[] not null
    check (cardinality(services) between 1 and 8),
  experience_years int not null check (experience_years between 0 and 60),
  gst_number text check (gst_number is null or gst_number ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  about text not null default '' check (char_length(about) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected', 'suspended')),
  created_at timestamptz not null default now()
);

alter table public.vendors enable row level security;

revoke all on public.vendors from anon, authenticated;
-- browsers may insert and edit only these columns, never status or owner_id
grant insert (business_name, contact_name, phone, city, state, pincode, categories, services, experience_years, gst_number, about)
  on public.vendors to authenticated;
grant update (business_name, contact_name, phone, city, state, pincode, categories, services, experience_years, gst_number, about)
  on public.vendors to authenticated;
grant select on public.vendors to authenticated;

drop policy if exists vendors_read_own on public.vendors;
create policy vendors_read_own on public.vendors
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists vendors_insert_own on public.vendors;
create policy vendors_insert_own on public.vendors
  for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending' and public.email_confirmed());

drop policy if exists vendors_update_own on public.vendors;
create policy vendors_update_own on public.vendors
  for update to authenticated
  using (owner_id = auth.uid() and status <> 'suspended')
  with check (owner_id = auth.uid() and status <> 'suspended');

-- The public list: verified vendors only, and no phone number.
-- A view owned by the database owner may read the table even though browsers cannot.
create or replace view public.vendor_listings
with (security_invoker = false) as
  select id, business_name, city, state, pincode, categories, services, experience_years, about
  from public.vendors
  where status = 'verified';

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.vendor_listings from public, anon, authenticated;
grant select on public.vendor_listings to anon, authenticated;

-- (needs the vendors table above, so it is created here)
create or replace function public.vendor_is_verified(v uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.vendors where id = v and status = 'verified');
$$;

revoke all on function public.vendor_is_verified(uuid) from public;
grant execute on function public.vendor_is_verified(uuid) to authenticated;

-- ---------- design requests ----------

create table if not exists public.design_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  customer_name text not null check (char_length(customer_name) between 2 and 60),
  customer_phone text not null check (customer_phone ~ '^[6-9][0-9]{9}$'),
  customer_city text not null check (char_length(customer_city) between 2 and 60),
  project_type text not null check (project_type in ('Residential', 'Commercial', 'Agricultural')),
  message text not null default '' check (char_length(message) <= 500),
  kwp numeric(7, 2) check (kwp is null or kwp between 0.1 and 5000),
  panels int check (panels is null or panels between 1 and 6000),
  status text not null default 'sent' check (status in ('sent', 'chosen', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists design_requests_vendor_idx on public.design_requests (vendor_id, created_at desc);
create index if not exists design_requests_customer_idx on public.design_requests (customer_id, created_at desc);

alter table public.design_requests enable row level security;

revoke all on public.design_requests from anon, authenticated;
grant insert (vendor_id, customer_name, customer_phone, customer_city, project_type, message, kwp, panels)
  on public.design_requests to authenticated;
grant update (status) on public.design_requests to authenticated;
grant select on public.design_requests to authenticated;

drop policy if exists requests_read_own on public.design_requests;
create policy requests_read_own on public.design_requests
  for select to authenticated using (customer_id = auth.uid());

drop policy if exists requests_insert_own on public.design_requests;
create policy requests_insert_own on public.design_requests
  for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'sent'
    and public.email_confirmed()
    and public.vendor_is_verified(vendor_id)
  );

-- a customer may only mark their own request as chosen or closed
drop policy if exists requests_update_own on public.design_requests;
create policy requests_update_own on public.design_requests
  for update to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid() and status in ('chosen', 'closed'));

-- flood limits
create or replace function public.limit_design_requests()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.design_requests
      where customer_id = new.customer_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many requests. Please try again in an hour.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.design_requests
      where customer_id = new.customer_id and created_at > now() - interval '1 day') >= 15 then
    raise exception 'Daily request limit reached. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.design_requests
             where customer_id = new.customer_id and vendor_id = new.vendor_id
               and created_at > now() - interval '1 day') then
    raise exception 'You already sent a request to this installer today.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists design_requests_limit on public.design_requests;
create trigger design_requests_limit
  before insert on public.design_requests
  for each row execute function public.limit_design_requests();

-- What a vendor sees: their own requests, with the customer's name and phone hidden
-- until the customer has chosen them.
create or replace view public.vendor_inbox
with (security_invoker = false) as
  select r.id, r.created_at, r.customer_city, r.project_type, r.message, r.kwp, r.panels, r.status,
         case when r.status = 'chosen' then r.customer_name end as customer_name,
         case when r.status = 'chosen' then r.customer_phone end as customer_phone
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where v.owner_id = auth.uid() and v.status = 'verified';

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.vendor_inbox from public, anon, authenticated;
grant select on public.vendor_inbox to authenticated;

-- What a customer sees: their own requests with the vendor's business name.
create or replace view public.customer_requests
with (security_invoker = false) as
  select r.id, r.created_at, r.status, r.project_type, r.kwp, r.panels,
         v.business_name as vendor_name, v.city as vendor_city
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where r.customer_id = auth.uid();

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.customer_requests from public, anon, authenticated;
grant select on public.customer_requests to authenticated;

-- ---------- how you verify a vendor ----------
-- Supabase > Table Editor > vendors > change status from "pending" to "verified".
-- To remove a bad vendor: set status to "suspended".
