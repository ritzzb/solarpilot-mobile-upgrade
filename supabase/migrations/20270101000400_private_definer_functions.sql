-- L1, L2, L3.
--  * The privileged code moves to a "private" schema that the API does not expose.
--  * The three views keep their names and columns, and now run with the caller's rights.
--  * A mobile number typed into free text is hidden from a vendor until the customer chooses them.
-- Run after 0100 to 0300. Safe to run more than once. No table or data is changed.
-- Do NOT add "private" to Settings > API > Exposed schemas.
begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ---------- helpers used by RLS policies ----------
create or replace function private.email_confirmed()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;

create or replace function private.vendor_is_verified(v uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.vendors where id = v and status = 'verified');
$$;

-- hides Indian mobile numbers, with or without +91 and separators
create or replace function private.mask_phone(t text)
returns text language sql immutable set search_path = ''
as $$
  select regexp_replace(t,
    '(?<![0-9])(\+?91[ .()-]{0,3}|0)?[6-9]([ .()-]{0,2}[0-9]){9}(?![0-9])',
    '[number hidden]', 'g');
$$;

-- ---------- view bodies ----------
create or replace function private.vendor_listings()
returns table (id uuid, business_name text, city text, state text, pincode text,
               categories text[], services text[], experience_years int, about text)
language sql stable security definer set search_path = ''
as $$
  select v.id, v.business_name, v.city, v.state, v.pincode, v.categories, v.services, v.experience_years, v.about
  from public.vendors v
  where v.status = 'verified';
$$;

create or replace function private.vendor_inbox()
returns table (id uuid, created_at timestamptz, customer_city text, project_type text, message text,
               kwp numeric, panels int, status text, customer_name text, customer_phone text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.created_at,
         case when r.status = 'chosen' then r.customer_city else private.mask_phone(r.customer_city) end,
         r.project_type,
         case when r.status = 'chosen' then r.message else private.mask_phone(r.message) end,
         r.kwp, r.panels, r.status,
         case when r.status = 'chosen' then r.customer_name end,
         case when r.status = 'chosen' then r.customer_phone end
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where v.owner_id = auth.uid() and v.status = 'verified';
$$;

create or replace function private.customer_requests()
returns table (id uuid, created_at timestamptz, status text, project_type text, kwp numeric, panels int,
               vendor_name text, vendor_city text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.created_at, r.status, r.project_type, r.kwp, r.panels, v.business_name, v.city
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where r.customer_id = auth.uid();
$$;

-- ---------- execute rights: only what each role needs ----------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.vendor_listings() to anon, authenticated, service_role;
grant execute on function private.email_confirmed() to authenticated, service_role;
grant execute on function private.vendor_is_verified(uuid) to authenticated, service_role;
grant execute on function private.vendor_inbox() to authenticated, service_role;
grant execute on function private.customer_requests() to authenticated, service_role;
grant execute on function private.mask_phone(text) to service_role;

-- ---------- views: same names and columns, now with the caller's rights ----------
create or replace view public.vendor_listings with (security_invoker = true) as
  select id, business_name, city, state, pincode, categories, services, experience_years, about
  from private.vendor_listings();

create or replace view public.vendor_inbox with (security_invoker = true) as
  select id, created_at, customer_city, project_type, message, kwp::numeric(7, 2) as kwp, panels, status,
         customer_name, customer_phone
  from private.vendor_inbox();

create or replace view public.customer_requests with (security_invoker = true) as
  select id, created_at, status, project_type, kwp::numeric(7, 2) as kwp, panels, vendor_name, vendor_city
  from private.customer_requests();

revoke all on public.vendor_listings, public.vendor_inbox, public.customer_requests from public, anon, authenticated;
grant select on public.vendor_listings to anon, authenticated;
grant select on public.vendor_inbox, public.customer_requests to authenticated;

-- ---------- policies: same rules, now calling the private helpers ----------
drop policy if exists vendors_insert_own on public.vendors;
create policy vendors_insert_own on public.vendors
  for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending' and private.email_confirmed());

drop policy if exists requests_insert_own on public.design_requests;
create policy requests_insert_own on public.design_requests
  for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'sent'
    and private.email_confirmed()
    and private.vendor_is_verified(vendor_id)
  );

-- ---------- retire the public helpers ----------
do $$
declare other text;
begin
  -- stop if any policy you added yourself still calls one of the old helpers
  select string_agg(distinct p.polrelid::regclass::text || '.' || p.polname, ', ') into other
  from pg_catalog.pg_depend d
  join pg_catalog.pg_policy p on p.oid = d.objid and d.classid = 'pg_catalog.pg_policy'::regclass
  where d.refclassid = 'pg_catalog.pg_proc'::regclass
    and d.refobjid in (to_regprocedure('public.email_confirmed()'), to_regprocedure('public.vendor_is_verified(uuid)'));
  if other is not null then
    raise exception 'Other policies still use the public helpers: %. Nothing was changed.', other;
  end if;

  if to_regprocedure('public.email_confirmed()') is not null then
    revoke all on function public.email_confirmed() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.vendor_is_verified(uuid)') is not null then
    revoke all on function public.vendor_is_verified(uuid) from public, anon, authenticated;
  end if;
end;
$$;

revoke all on function public.limit_design_requests() from public, anon, authenticated;

commit;
